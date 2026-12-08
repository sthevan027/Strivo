import { Avatar } from "@/src/components/ui/avatar";
import { AppText } from "@/src/components/ui/text";
import type { FeedPost as FeedPostData } from "@/src/services/feed";
import { colors } from "@/src/theme/tokens";
import { timeAgo } from "@/src/utils/format";
import { ResizeMode, Video } from "expo-av";
import { Image } from "expo-image";
import { MoreHorizontal, Play, Share2 } from "lucide-react-native";
import { memo, useState } from "react";
import {
  Pressable,
  ScrollView,
  Share,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";

interface FeedPostProps {
  post: FeedPostData;
  /** path → URL assinada (bucket privado). */
  mediaUrls: Record<string, string>;
  isMine: boolean;
  isFollowing: boolean;
  onToggleFollow: (authorId: string) => void;
  onOpenProfile: (authorId: string) => void;
  onMore: (post: FeedPostData) => void;
}

/** Proporção da mídia no design (366 × 330). */
const MEDIA_RATIO = 366 / 330;

function FeedPostBase({
  post,
  mediaUrls,
  isMine,
  isFollowing,
  onToggleFollow,
  onOpenProfile,
  onMore,
}: FeedPostProps) {
  const handle = post.author.username ?? post.author.name;

  const share = () =>
    Share.share({
      message: post.caption
        ? `${post.caption}\n\n— @${handle} no Strivo`
        : `Veja a publicação de @${handle} no Strivo`,
    }).catch(() => {});

  return (
    <View className="pb-5">
      {/* Autor */}
      <View className="flex-row items-center gap-[10px] pl-4 pr-[6px] py-2">
        <Pressable
          onPress={() => onOpenProfile(post.author_id)}
          accessibilityRole="link"
          accessibilityLabel={`Perfil de ${handle}`}
          className="flex-1 flex-row items-center gap-[10px]"
        >
          <Avatar id={post.author_id} label={handle} uri={post.author.avatar} size={36} />
          <View className="flex-1">
            <AppText weight="bold" className="text-[15px]" numberOfLines={1}>
              {handle}
            </AppText>
            <AppText className="text-[12px] text-fg-muted">{timeAgo(post.created_at)}</AppText>
          </View>
        </Pressable>

        {!isMine && (
          <Pressable
            onPress={() => onToggleFollow(post.author_id)}
            accessibilityRole="button"
            accessibilityState={{ selected: isFollowing }}
            className="h-8 items-center justify-center rounded-full px-4 active:opacity-80"
            style={
              isFollowing
                ? { backgroundColor: colors.surface.DEFAULT, borderWidth: 1, borderColor: colors.line.strong }
                : { backgroundColor: colors.fg.DEFAULT }
            }
          >
            <AppText
              weight="bold"
              className="text-[13px]"
              style={{ color: isFollowing ? colors.fg.DEFAULT : colors.canvas }}
            >
              {isFollowing ? "Seguindo" : "Seguir"}
            </AppText>
          </Pressable>
        )}

        <Pressable
          onPress={() => onMore(post)}
          accessibilityRole="button"
          accessibilityLabel="Mais opções"
          hitSlop={6}
          className="h-11 w-11 items-center justify-center"
        >
          <MoreHorizontal size={22} color={colors.fg.DEFAULT} />
        </Pressable>
      </View>

      {post.media.length > 0 && <MediaCarousel post={post} mediaUrls={mediaUrls} />}

      {/* Ações */}
      <View className="flex-row items-center justify-end px-[10px] pt-1">
        <Pressable
          onPress={share}
          accessibilityRole="button"
          accessibilityLabel="Compartilhar"
          className="h-11 w-11 items-center justify-center"
        >
          <Share2 size={22} color={colors.fg.DEFAULT} />
        </Pressable>
      </View>

      {!!post.caption && (
        <AppText className="px-4 text-[14px] leading-[20px]">
          <AppText weight="bold" className="text-[14px]">
            {handle}{" "}
          </AppText>
          {post.caption}
        </AppText>
      )}
    </View>
  );
}

function MediaCarousel({
  post,
  mediaUrls,
}: {
  post: FeedPostData;
  mediaUrls: Record<string, string>;
}) {
  const [width, setWidth] = useState(0);
  const [index, setIndex] = useState(0);
  const height = width / MEDIA_RATIO;
  const total = post.media.length;

  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (width > 0) setIndex(Math.round(e.nativeEvent.contentOffset.x / width));
  };

  return (
    <View className="mx-3 overflow-hidden rounded-[14px] bg-surface" onLayout={onLayout}>
      {width > 0 && (
        <ScrollView
          horizontal
          pagingEnabled
          scrollEnabled={total > 1}
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={onScroll}
        >
          {post.media.map((m) => (
            <MediaItem key={m.id} uri={mediaUrls[m.path]} kind={m.kind} width={width} height={height} />
          ))}
        </ScrollView>
      )}
      {width === 0 && <View style={{ aspectRatio: MEDIA_RATIO }} />}

      {total > 1 && (
        <View className="absolute right-3 top-3 rounded-full bg-black/60 px-[10px] py-1">
          <AppText weight="semibold" className="text-[12px]">
            {index + 1}/{total}
          </AppText>
        </View>
      )}
    </View>
  );
}

function MediaItem({
  uri,
  kind,
  width,
  height,
}: {
  uri: string | undefined;
  kind: "photo" | "video";
  width: number;
  height: number;
}) {
  const [playing, setPlaying] = useState(false);

  if (!uri) {
    return <View style={{ width, height }} className="bg-surface" />;
  }

  if (kind === "photo") {
    return (
      <Image
        source={{ uri }}
        style={{ width, height }}
        contentFit="cover"
        transition={150}
        accessibilityLabel="Foto da publicação"
      />
    );
  }

  return (
    <Pressable
      onPress={() => setPlaying((p) => !p)}
      accessibilityRole="button"
      accessibilityLabel={playing ? "Pausar vídeo" : "Reproduzir vídeo"}
      style={{ width, height }}
    >
      <Video
        source={{ uri }}
        style={{ width, height }}
        resizeMode={ResizeMode.COVER}
        shouldPlay={playing}
        isLooping
        isMuted={false}
      />
      {!playing && (
        <View className="absolute inset-0 items-center justify-center">
          <View className="h-14 w-14 items-center justify-center rounded-full bg-black/55">
            <Play size={26} color="#FFFFFF" fill="#FFFFFF" />
          </View>
        </View>
      )}
    </Pressable>
  );
}

export const FeedPost = memo(FeedPostBase);
