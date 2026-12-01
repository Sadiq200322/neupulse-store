import { useState } from "react";

export function Film({
  src,
  poster,
  title,
  fallback,
}: {
  src: string;
  poster: string;
  title: string;
  fallback: string;
}) {
  const [play, setPlay] = useState(false);
  const [backup, setBackup] = useState(false);

  return (
    <div className="overflow-hidden rounded-card bg-ink">
      {play ? (
        backup ? (
          <iframe
            className="aspect-video w-full"
            src={fallback}
            title={title}
            allow="autoplay; encrypted-media; picture-in-picture"
            allowFullScreen
          />
        ) : (
          <video
            className="aspect-video w-full bg-ink"
            poster={poster}
            controls
            autoPlay
            playsInline
            preload="none"
            src={src}
            onError={() => setBackup(true)}
          />
        )
      ) : (
        <button
          type="button"
          className="tap relative block w-full"
          onClick={() => setPlay(true)}
          aria-label={`Play ${title}`}
        >
          <img src={poster} alt="" className="aspect-video w-full object-cover" />
          <span className="absolute inset-0 grid place-items-center bg-ink/20">
            <span className="rounded-full bg-paper px-5 py-3 text-sm font-medium text-ink">Play film</span>
          </span>
        </button>
      )}
    </div>
  );
}
