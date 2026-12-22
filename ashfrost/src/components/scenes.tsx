"use client";
import dynamic from "next/dynamic";

const wait = () => <div className="stage-fallback absolute inset-0" />;
/** Three.js loads after first paint and never runs on the server. */
export const Stage = dynamic(() => import("./three/Stage"), { ssr: false, loading: wait });
export const ValleyScene = dynamic(() => import("./three/ValleyScene"), { ssr: false });
export const RealmScene = dynamic(() => import("./three/RealmScene"), { ssr: false });
