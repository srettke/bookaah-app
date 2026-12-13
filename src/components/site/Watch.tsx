import { useRef, useState } from "react";
import { Link } from "@tanstack/react-router";

import { SITE_VIDEO_POSTER, SITE_VIDEO_URL } from "@/lib/site-video";

/**
 * The "Just text Jess" video, played right on the page inside a phone. `videoFirst` puts the phone
 * above the words on a narrow screen (the /watch page, opened from a text).
 */
export function Watch({ videoFirst = false }: { videoFirst?: boolean } = {}) {
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);

  function play() {
    const v = video.current;
    if (!v) return;
    setPlaying(true);
    // Started from the tap itself, so phones play it with sound.
    v.play().catch(() => setPlaying(false));
  }

  return (
    <section id="watch" style={{ padding: "64px 24px", background: "var(--bk-tint)" }}>
      <div
        style={{
          maxWidth: "1160px",
          margin: "0 auto",
          display: "flex",
          flexWrap: videoFirst ? "wrap" : "wrap-reverse",
          alignItems: "center",
          justifyContent: "center",
          gap: "48px",
        }}
      >
        <div
          style={{
            flex: "0 1 360px",
            minWidth: "0",
            position: "relative",
            display: "flex",
            justifyContent: "center",
          }}
        >
          <div
            aria-hidden="true"
            style={{
              position: "absolute",
              top: "12%",
              width: "min(360px, 90vw)",
              aspectRatio: "1",
              borderRadius: "50%",
              background: "var(--bk-pink-soft)",
            }}
          />
          <div
            style={{
              position: "relative",
              zIndex: "1",
              width: "min(320px, 84vw)",
              boxSizing: "border-box",
              padding: "10px",
              background: "var(--bk-device)",
              borderRadius: "48px",
              boxShadow: "0 30px 60px rgba(78,8,102,0.22)",
            }}
          >
            <div
              style={{
                position: "relative",
                aspectRatio: "300 / 640",
                background: "var(--bk-device)",
                borderRadius: "38px",
                overflow: "hidden",
                display: "flex",
                flexDirection: "column",
                justifyContent: "center",
              }}
            >
              <div
                aria-hidden="true"
                style={{
                  position: "absolute",
                  zIndex: "2",
                  top: "12px",
                  left: "50%",
                  transform: "translateX(-50%)",
                  width: "32%",
                  height: "28px",
                  borderRadius: "16px",
                  background: "var(--bk-ink)",
                }}
              />
              <div style={{ position: "relative", width: "100%", aspectRatio: "9 / 16" }}>
                <video
                  ref={video}
                  src={SITE_VIDEO_URL}
                  poster={SITE_VIDEO_POSTER}
                  preload="none"
                  playsInline
                  controls={playing}
                  onEnded={() => setPlaying(false)}
                  aria-label="Just text Jess: Sarah books clients from the beach by texting her assistant"
                  style={{
                    display: "block",
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                    background: "var(--bk-device)",
                  }}
                />
                {!playing && (
                  <button
                    type="button"
                    onClick={play}
                    aria-label="Play the video"
                    style={{
                      position: "absolute",
                      inset: "0",
                      border: "0",
                      padding: "0",
                      background: "transparent",
                      cursor: "pointer",
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: "14px",
                    }}
                  >
                    <span
                      aria-hidden="true"
                      style={{
                        width: "96px",
                        height: "96px",
                        borderRadius: "50%",
                        background: "var(--bk-pink)",
                        boxShadow: "0 14px 36px rgba(42,8,56,0.35)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <svg width="40" height="44" viewBox="0 0 40 44" aria-hidden="true">
                        <path
                          d="M8 4.5 L35 22 L8 39.5 Z"
                          style={{ fill: "var(--bk-white)", stroke: "var(--bk-white)" }}
                          strokeWidth="5"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </span>
                    <span
                      style={{
                        padding: "6px 14px",
                        borderRadius: "999px",
                        background: "var(--bk-white)",
                        color: "var(--bk-plum)",
                        fontSize: "15px",
                        fontWeight: "800",
                      }}
                    >
                      Watch · 90 sec
                    </span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
        <div
          style={{
            flex: "1 1 420px",
            minWidth: "0",
            maxWidth: "560px",
            display: "flex",
            flexDirection: "column",
            gap: "18px",
          }}
        >
          <span
            style={{
              alignSelf: "flex-start",
              padding: "8px 16px",
              borderRadius: "999px",
              background: "var(--bk-pink-soft)",
              color: "var(--bk-pink-deep)",
              fontSize: "16px",
              fontWeight: "800",
            }}
          >
            See it in action
          </span>
          <h2
            style={{
              margin: "0",
              fontSize: "clamp(36px, 4.6vw, 56px)",
              lineHeight: "1.05",
              fontWeight: "900",
              letterSpacing: "-0.02em",
              color: "var(--bk-plum)",
            }}
          >
            Just text Jess.
          </h2>
          <p
            style={{
              margin: "0",
              fontSize: "clamp(18px, 1.5vw, 20px)",
              lineHeight: "1.55",
              color: "var(--bk-text)",
            }}
          >
            Sarah's at the beach with Mia. From her towel she texts her assistant to move a booking,
            checks the five clients already booked for tomorrow, and gets all her Melbourne clients
            texted for Monday. No app to open, no second phone.
          </p>
          <Link
            to="/auth"
            search={{ mode: "signup" }}
            style={{
              alignSelf: "flex-start",
              height: "56px",
              padding: "0 28px",
              borderRadius: "16px",
              background: "var(--bk-pink)",
              color: "var(--bk-white)",
              display: "flex",
              alignItems: "center",
              fontSize: "18px",
              fontWeight: "800",
            }}
          >
            Get your number
          </Link>
        </div>
      </div>
    </section>
  );
}
