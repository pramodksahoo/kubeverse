import {z} from 'zod'
import data from './living-cluster.json'
import scaleData from './scale-out.json'
import packetData from './packet-patrol.json'
export const scaleRules=z.enum(['desired','ready','traffic'])
const labSchema=z.strictObject({
 id:z.literal('scale-out'),title:z.string(),summary:z.string(),version:z.literal('1.0.0'),
 profile:z.literal('kubernetes-city-1'),difficulty:z.literal('beginner'),durationMinutes:z.number().positive(),
 references:z.array(z.url()).min(1),debrief:z.string(),steps:z.array(z.strictObject({
 rule:scaleRules,title:z.string(),instruction:z.string(),command:z.string()
 })).length(3)
})
export const scaleLab=labSchema.parse(scaleData)
export const packetLab=labSchema.extend({
 id:z.literal('packet-patrol'),
 steps:z.array(z.strictObject({rule:z.enum(['delivery','rotation','survivor']),title:z.string(),instruction:z.string(),command:z.string()})).length(3)
}).parse(packetData)
export const rule=z.enum(['inspected','deployment','baseline','fault','recovery','verified'])
export const schema=z.strictObject({
 id:z.literal('living-cluster'),version:z.literal('1.0.0'),world:z.literal('kubernetes'),difficulty:z.literal('beginner'),seed:z.number().int(),profile:z.literal('kubernetes-city-1'),
 title:z.string().min(1),summary:z.string().min(1),durationMinutes:z.number().int().positive(),
 nodes:z.array(z.strictObject({name:z.string(),cpuMilli:z.number().int().positive(),memoryMi:z.number().int().positive()})).length(2),
 files:z.strictObject({'/workspace/deployment.yaml':z.string().max(16000)}),references:z.array(z.url()).min(1),
 steps:z.array(z.strictObject({rule,title:z.string().min(1),instruction:z.string().min(1),command:z.string().optional()})).length(6)
})
export const scenario=schema.parse(data)
