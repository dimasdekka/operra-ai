"use client";
import { useCallback, useEffect, useRef } from "react";
import { useOffice, type Avatar } from "../store";
import { registerMapOverlay } from "./overlayPositions";
import { projectOffice } from "../scene/coordinates";
import { DeskActions } from "./DeskActions";
import { PresentationControls } from './meeting/PresentationControls';
function HeadOverlayItem({ player, isMe, }: {
    player: Avatar;
    isMe: boolean;
}) {
    const office = useOffice();
    const videoRef = useRef<HTMLVideoElement>(null);
    const stream = isMe ? office.localStream : (office.streams.get(player.id) ?? null);
    const isCamOn = !!player.cam;
    const hasLiveVideo = !!stream && stream.getVideoTracks().some((t) => t.readyState === "live" && t.enabled);
    useEffect(() => {
        const v = videoRef.current;
        if (v && v.srcObject !== stream) {
            v.srcObject = stream;
        }
    }, [stream, isCamOn]);
    const bindHead = useCallback((node: HTMLDivElement | null) => registerMapOverlay("head:" + player.id, node), [player.id]);
    return (<div id={`head-overlay-${player.id}`} ref={bindHead} style={{
            position: "absolute",
            left: 0,
            top: 0,
            willChange: "transform",
            pointerEvents: "none",
            zIndex: isMe ? 35 : 30,
            transition: "none",
        }}>
      <div style={{ transform: "translate(-50%, -100%)" }}>
      {player.reaction && performance.now() - player.reaction.at < 3500 ? <div className="head-3d-reaction">{player.reaction.emoji}</div> : player.hand ? <div className="head-3d-reaction">✋</div> : null}
      {isCamOn ? (
        // Floating Video Bubble directly above avatar head (Gather-style compact screen, NO name when cam is ON)
        <div className="player-video-bubble" style={{
                position: "relative",
                width: "96px",
                height: "72px",
                borderRadius: "10px",
                backgroundColor: "#0d0f15",
                border: "2px solid #6366f1",
                boxShadow: "0 6px 20px rgba(0, 0, 0, 0.45), 0 2px 8px rgba(99, 102, 241, 0.25)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
            }}>
          {/* Live Video Feed container */}
          <div style={{
                position: "absolute",
                inset: 0,
                borderRadius: "8px",
                overflow: "hidden",
                backgroundColor: "#111318",
            }}>
            <video ref={videoRef} autoPlay playsInline muted={isMe} style={{
                width: "100%",
                height: "100%",
                objectFit: "cover",
                transform: isMe && !player.screen ? "scaleX(-1)" : "none",
                display: hasLiveVideo ? "block" : "none",
            }}/>
            {!hasLiveVideo && (<div style={{
                    width: "100%",
                    height: "100%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: "#161922",
                }}>
                <div style={{
                    width: "32px",
                    height: "32px",
                    borderRadius: "50%",
                    backgroundColor: "#5c52e6",
                    color: "#ffffff",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: "13px",
                    fontWeight: 700,
                    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
                }}>
                  {player.name ? player.name.charAt(0).toUpperCase() : "U"}
                </div>
              </div>)}
          </div>

          {/* Downward triangle caret pointing directly to the avatar's head */}
          <div style={{
                position: "absolute",
                bottom: "-6px",
                left: "50%",
                transform: "translateX(-50%)",
                width: 0,
                height: 0,
                borderLeft: "6px solid transparent",
                borderRight: "6px solid transparent",
                borderTop: "6px solid #6366f1",
            }}/>
        </div>) : (
        // Sleek HD Vector Nametag Pill (when camera is off)
        <div className="player-name-pill" style={{
                position: "relative",
                display: "flex",
                alignItems: "center",
                gap: "6px",
                padding: "3px 10px",
                borderRadius: "9999px",
                backgroundColor: isMe ? "#5c52e6" : "rgba(24, 25, 29, 0.95)",
                border: isMe ? "1px solid #818cf8" : "1px solid rgba(255, 255, 255, 0.16)",
                boxShadow: "0 3px 10px rgba(0, 0, 0, 0.35)",
                color: "#ffffff",
                fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
                fontSize: "11px",
                fontWeight: 600,
                whiteSpace: "nowrap",
                letterSpacing: "-0.01em",
            }}>
          {/* Green Status Dot (No X!) */}
          <span style={{
                width: "6px",
                height: "6px",
                borderRadius: "50%",
                backgroundColor: player.status === "away" ? "#a8b0a0" : player.status === "busy" ? "#e6b66c" : "#85b88a",
                boxShadow: "0 0 4px rgba(34, 197, 94, 0.6)",
                flexShrink: 0,
            }}/>
          <span style={{
                maxWidth: "140px",
                overflow: "hidden",
                textOverflow: "ellipsis",
            }}>
            {player.name}
          </span>
          {player.id.startsWith('ai:')&&<span className="ai-badge">AI</span>}

          {/* Downward Caret pointing to head center */}
          <div className="player-name-pointer" style={{
                position: "absolute",
                bottom: "-4px",
                left: "50%",
                transform: "translateX(-50%)",
                width: 0,
                height: 0,
                borderLeft: "4px solid transparent",
                borderRight: "4px solid transparent",
                borderTop: isMe ? "4px solid #5c52e6" : "4px solid rgba(24, 25, 29, 0.95)",
            }}/>
        </div>)}
      </div>
    </div>);
}
export function OfficeOverlay() {
    const office = useOffice();
    const view = office.view;
    const zoom = office.zoom;
    if (view.w === 0 || view.h === 0) return null;
    const isOverview = zoom <= 0.65;
    // 4. Player Head Overlays (Nametag Pills & Camera Video Bubbles)
    const renderPlayerOverlays = () => {
        if (isOverview)
            return null;
        return Array.from(office.players.values()).filter(p => office.preferences.nameLabels || p.cam).map((p) => (<HeadOverlayItem key={p.id} player={p} isMe={p.id === office.meId}/>));
    };
    return (<div className="office-overlay" style={{
            position: "absolute",
            inset: 0,
            pointerEvents: "none",
            zIndex: 4,
            overflow: "hidden",
        }}>
      <DeskActions/>
      {renderPlayerOverlays()}
      <PresentationControls/>
    </div>);
}
