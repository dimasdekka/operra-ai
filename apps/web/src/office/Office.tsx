"use client"
import type { AvatarLook } from "../shared/protocol"
import { Office3D } from "./scene/Office3D"
import { OfficeIsland } from './ui/OfficeIsland'
import { WorkforceManager } from './ui/ai/WorkforceManager'
import { ConversationGrid } from './ui/meeting/VideoBar'
import { useEffect, useState } from "react"
import { SPAWN } from "./world/map"
import { joinOffice, leaveOffice } from "./session"
import { store, useOffice } from "./store"
import { InviteDialog } from "./ui/modals/InviteDialog"
import { returningProfile, saveProfile } from "./services/profile"
import { lazy, Suspense } from "react"
const Documentation = lazy(() => import("../modules/documentation/Documentation"))
import {
  BuildPanel,
  CalendarMain,
  ChatMain,
  CommandPalette,
  OfficeOverlay,
  JoinScreen,
  MapControls,
  MeetingRestore,
  MeetingView,
  Minimap,
  Rail,
  SettingsModal,
  Sidebar,
  Spotlight,
  StageHeader,
  ToastBar,
  Toolbar,
  VideoBar,
} from "./ui"

function Stage({ onLeave }: { onLeave: () => void }) {
  const office = useOffice()
  const chat = office.sidebar === "chat"
  const calendar = office.sidebar === "calendar"
  const docs = office.sidebar === "docs"
  return (
    <main className={`stage ${chat ? "is-chat" : ""} ${calendar ? "is-calendar" : ""} ${docs ? "is-docs" : ""}`}>
      {/* The map keeps running underneath the chat/calendar so movement and audio continue. */}
      <Office3D />
      <OfficeOverlay />
      {docs ? <Suspense fallback={<div className="office-loading">Opening documentation...</div>}><Documentation onBack={() => office.openSidebar("people")} /></Suspense> : chat ? (
        <ChatMain />
      ) : calendar ? (
        <CalendarMain />
      ) : (
        <>
          <StageHeader />
          <OfficeIsland />
          <ConversationGrid />
          <MeetingView onLeave={onLeave} />
          <MeetingRestore />
          <Minimap />
          <MapControls />
          <BuildPanel />
          {!office.meetingViewOpen && <Toolbar onLeave={onLeave} />}
        </>
      )}
      <ToastBar />
      <Spotlight />
    </main>
  )
}

export default function Office() {
  const [savedProfile] = useState(returningProfile)
  const [joined, setJoined] = useState(!!savedProfile)
  const office = useOffice()

  useEffect(() => {
    if(savedProfile) {
      saveProfile({...savedProfile,setupComplete:true})
      joinOffice(savedProfile.name,savedProfile.look,SPAWN,savedProfile.role)
    }
    return () => leaveOffice()
  }, [savedProfile])

  const onJoin = ({ name, role, look, stream }: { name: string; role: string; look: AvatarLook; stream: MediaStream | null }) => {
    leaveOffice()
    saveProfile({name,role,look,setupComplete:true})
    store.localStream = stream
    joinOffice(name, look, SPAWN, role)
    setJoined(true)
  }
  const onLeave = () => {
    leaveOffice()
    setJoined(false)
  }

  if (!joined) return <JoinScreen onJoin={onJoin} />

  return (
    <div className={`office ${office.meetingViewOpen ? "is-meeting" : ""}`}>
      <Rail />
      {office.sidebar !== "docs" && <Sidebar onLeave={onLeave} />}
      <Stage onLeave={onLeave} />
      <CommandPalette />
      <SettingsModal />
      <InviteDialog />
      <WorkforceManager />
    </div>
  )
}
