import { colors, fonts } from "@/src/theme/strivo";
import { useEventListener } from "expo";
import { LinearGradient } from "expo-linear-gradient";
import { useVideoPlayer, VideoView } from "expo-video";
import { Heart, MessageCircle, MoreHorizontal, Music2, Pause, Send } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Avatar } from "./Avatar";

export type VideoItem = {
  id: number;
  url: string;
  caption: string | null;
  author: { id: string; name: string; avatar: string | null };
};

type Props = {
  item: VideoItem;
  height: number;
  /** Só o vídeo visível toca. */
  active: boolean;
  liked: boolean;
  likeCount: number;
  commentCount: number;
  following: boolean;
  isOwn: boolean;
  onLike: () => void;
  onComments: () => void;
  onShare: () => void;
  onMore: () => void;
  onFollow: () => void;
  onAuthor: () => void;
};

/**
 * Um vídeo da aba Vídeos (protótipo: Videos): tela cheia, tocar pausa,
 * toque duplo curte, ações à direita, autor e legenda embaixo e barra de progresso.
 */
export function VideoSlide({
  item,
  height,
  active,
  liked,
  likeCount,
  commentCount,
  following,
  isOwn,
  onLike,
  onComments,
  onShare,
  onMore,
  onFollow,
  onAuthor,
}: Props) {
  const player = useVideoPlayer(item.url, (p) => {
    p.loop = true;
    p.timeUpdateEventInterval = 0.25;
  });
  const [paused, setPaused] = useState(false);
  const [progress, setProgress] = useState(0);
  const lastTap = useRef(0);
  const tapTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEventListener(player, "timeUpdate", ({ currentTime }) => {
    if (player.duration > 0) setProgress(Math.min(1, currentTime / player.duration));
  });

  useEffect(() => {
    if (active && !paused) player.play();
    else player.pause();
  }, [active, paused, player]);

  useEffect(
    () => () => {
      if (tapTimer.current) clearTimeout(tapTimer.current);
    },
    [],
  );

  // Toque simples pausa/continua; toque duplo curte (sem descurtir).
  function onTap() {
    const now = Date.now();
    if (now - lastTap.current < 280) {
      if (tapTimer.current) clearTimeout(tapTimer.current);
      lastTap.current = 0;
      if (!liked) onLike();
      return;
    }
    lastTap.current = now;
    tapTimer.current = setTimeout(() => setPaused((p) => !p), 280);
  }

  return (
    <View style={{ height, backgroundColor: "#000" }}>
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        {/* Largura e altura explícitas: na web, sem elas o <video> fica em 300×150. */}
        <VideoView player={player} style={styles.video} contentFit="cover" nativeControls={false} />
      </View>
      <LinearGradient
        pointerEvents="none"
        colors={["rgba(0,0,0,0.55)", "transparent", "transparent", "rgba(0,0,0,0.9)"]}
        locations={[0, 0.22, 0.55, 1]}
        style={StyleSheet.absoluteFill}
      />

      <Pressable
        onPress={onTap}
        style={styles.tapArea}
        accessibilityRole="button"
        accessibilityLabel={paused ? "Tocar vídeo" : "Tocar para pausar"}
      >
        {paused ? (
          <View style={styles.pauseIcon}>
            <Pause size={44} color={colors.text} fill={colors.text} />
          </View>
        ) : null}
      </Pressable>

      <View style={styles.actions}>
        <Action label={formatCount(likeCount)} accessibilityLabel={liked ? "Descurtir" : "Curtir"} onPress={onLike}>
          <Heart
            size={30}
            color={liked ? colors.live : colors.text}
            fill={liked ? colors.live : "transparent"}
            strokeWidth={1.8}
          />
        </Action>
        <Action label={commentCount > 0 ? formatCount(commentCount) : "Comentar"} accessibilityLabel="Comentar" onPress={onComments}>
          <MessageCircle size={30} color={colors.text} strokeWidth={1.8} />
        </Action>
        <Action label="Enviar" accessibilityLabel="Compartilhar" onPress={onShare}>
          <Send size={28} color={colors.text} strokeWidth={1.8} />
        </Action>
        <Action label="Mais" accessibilityLabel="Mais opções" onPress={onMore}>
          <MoreHorizontal size={28} color={colors.text} strokeWidth={1.8} />
        </Action>
      </View>

      <View style={styles.info}>
        <View style={styles.authorRow}>
          <Pressable onPress={onAuthor} style={styles.author} accessibilityRole="link">
            <LinearGradient
              colors={colors.ringNew}
              locations={[0, 0.55, 1]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.ring}
            >
              <View style={styles.ringGap}>
                <Avatar uri={item.author.avatar} name={item.author.name} seed={item.author.id} size={32} />
              </View>
            </LinearGradient>
            <Text style={styles.username} numberOfLines={1}>
              {item.author.name}
            </Text>
          </Pressable>
          {!isOwn ? (
            <Pressable
              onPress={onFollow}
              style={[styles.follow, following && styles.following]}
              accessibilityRole="button"
              accessibilityState={{ selected: following }}
            >
              <Text style={[styles.followText, following && { color: colors.text }]}>
                {following ? "Seguindo" : "Seguir"}
              </Text>
            </Pressable>
          ) : null}
        </View>
        {item.caption ? (
          <Text style={styles.caption} numberOfLines={3}>
            {item.caption}
          </Text>
        ) : null}
        <View style={styles.sound}>
          <Music2 size={13} color="#D6DDD8" strokeWidth={2} />
          <Text style={styles.soundText} numberOfLines={1}>
            Som original · {item.author.name}
          </Text>
        </View>
      </View>

      <View style={styles.progressTrack} pointerEvents="none">
        <View style={[styles.progressFill, { width: `${progress * 100}%` }]} />
      </View>
    </View>
  );
}

function Action({
  children,
  label,
  accessibilityLabel,
  onPress,
}: {
  children: React.ReactNode;
  label: string;
  accessibilityLabel: string;
  onPress: () => void;
}) {
  return (
    <View style={styles.action}>
      <Pressable
        onPress={onPress}
        style={styles.actionButton}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
      >
        {children}
      </Pressable>
      <Text style={styles.actionLabel}>{label}</Text>
    </View>
  );
}

function formatCount(n: number) {
  if (n <= 0) return "Curtir";
  if (n < 1000) return String(n);
  return `${(Math.round(n / 100) / 10).toString().replace(".", ",")} mil`;
}

const styles = StyleSheet.create({
  video: { width: "100%", height: "100%" },
  tapArea: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center" },
  pauseIcon: { opacity: 0.85 },

  actions: { position: "absolute", right: 8, bottom: 24, alignItems: "center", gap: 6 },
  action: { alignItems: "center", gap: 2 },
  actionButton: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  actionLabel: { color: colors.text, fontFamily: fonts.bodySemibold, fontSize: 11 },

  info: { position: "absolute", left: 16, right: 84, bottom: 22 },
  authorRow: { flexDirection: "row", alignItems: "center", gap: 9 },
  author: { flexDirection: "row", alignItems: "center", gap: 9, flexShrink: 1 },
  ring: { width: 40, height: 40, borderRadius: 20, padding: 2 },
  ringGap: {
    flex: 1,
    borderRadius: 20,
    backgroundColor: colors.bg,
    alignItems: "center",
    justifyContent: "center",
  },
  username: { color: colors.text, fontFamily: fonts.bodyBold, fontSize: 15, flexShrink: 1 },
  follow: {
    height: 32,
    justifyContent: "center",
    paddingHorizontal: 14,
    borderRadius: 16,
    backgroundColor: colors.primary,
    marginLeft: 2,
  },
  following: { backgroundColor: "transparent", borderWidth: 1, borderColor: "rgba(255,255,255,0.55)" },
  followText: { color: colors.onPrimary, fontFamily: fonts.bodyBold, fontSize: 13 },
  caption: { color: colors.text, fontFamily: fonts.body, fontSize: 13, lineHeight: 18, marginTop: 8 },
  sound: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 10 },
  soundText: { color: "#D6DDD8", fontFamily: fonts.body, fontSize: 12, flexShrink: 1 },

  progressTrack: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: 2,
    backgroundColor: "rgba(255,255,255,0.28)",
  },
  progressFill: { height: "100%", backgroundColor: colors.text },
});
