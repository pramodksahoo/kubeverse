/** Types for the architecture simulator. Data lives beside this file; the engine is src/game/arch.ts. */
export type Pt = [number, number]
export type NodeNo = 1 | 2
export type CompType = 'kubectl' | 'user' | 'lb' | 'api' | 'etcd' | 'sched' | 'cm' | 'kubelet' | 'kproxy' | 'runtime' | 'cni'
export type Group = 'ext' | 'cp' | 'wk'
export interface Comp { t: CompType; n: string; sub: string; ic: 'monitor' | 'globe' | 'lb' | 'hub' | 'db' | 'cal' | 'loop' | 'pulse' | 'shuffle' | 'box' | 'net'; g: Group; node?: NodeNo }
export interface Rect { x: number; y: number; w: number; h: number }

/** Which plane a connection belongs to: control (c) or network (n). Drives the lens filter. */
export type Plane = 'c' | 'n'
export interface Edge { id: string; from: string; to: string; pts: Pt[]; g: Plane; lab: string | null }

export type FlowKind = 'req' | 'write' | 'watch' | 'resp' | 'data' | 'health'
/** One packet on one edge. `rev` travels from `to` back to `from`; `par` runs alongside the previous flow. */
export interface Flow { e: string; k: FlowKind; l: string; rev: boolean; par: boolean }

export type Phase = 'Pending' | 'Scheduled' | 'Creating' | 'Running' | 'Terminating'
export interface Pod { name: string; node: NodeNo | null; slot: number | null; phase: Phase; ip: string }

/** Serializable state changes. Every step's effect on the cluster is a list of these. */
export type Op =
  | { op: 'desired'; n: number }
  | { op: 'touchKeys'; keys: string[] }
  | { op: 'addKeys'; keys: string[] }
  | { op: 'addPods'; pods: Pod[] }
  | { op: 'bind'; binds: [name: string, node: NodeNo, slot: number][] }
  | { op: 'phase'; names: string[] | 'all'; phase: Phase }
  | { op: 'ips'; ips: Record<string, string> }
  | { op: 'removePod'; name: string }
  | { op: 'nodeDown'; node: NodeNo }
  | { op: 'evict'; node: NodeNo }

export interface Internal { c: CompType; n?: NodeNo; hl: number[] }
export interface Step { t: string; say: string; fl: Flow[]; act: string[]; deep: string; pl: string; x: Internal | null; ops: Op[] }
export type ScenarioId = 'apply' | 'scale' | 'delete' | 'get' | 'logs' | 'ext' | 'hb'
export interface Scenario { id: ScenarioId; cmd: string; title: string; desc: string; ic: 'play' | 'zap' | 'shield' | 'eye' | 'term' | 'route' | 'bell'; cls: '' | 'net' | 'hb'; init: 'empty' | 'running'; steps: Step[] }

export interface ClusterState { keys: string[]; hot: string[]; pods: Pod[]; down: Record<NodeNo, boolean>; desired: number }
