"use client";

import dynamic from "next/dynamic";
import { Component, type ReactNode } from "react";

const SculptureCanvas = dynamic(() => import("./sculpture-canvas"), {ssr:false});

class SceneBoundary extends Component<{children: ReactNode},{failed:boolean}> {
  state = {failed:false};
  static getDerivedStateFromError() { return {failed:true}; }
  render() { return this.state.failed ? null : this.props.children; }
}

export function OperraSculpture() {
  return <div style={{position:"absolute",inset:0}} aria-hidden="true"><SceneBoundary><SculptureCanvas /></SceneBoundary></div>;
}
