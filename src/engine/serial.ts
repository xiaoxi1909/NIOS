import type {Context} from '@deepseek-ai/cordis'
import {register} from './index.js'
export const name='novelos-serial-tools'
export const inject=['tools']
export function apply(ctx:Context){register(ctx,true)}
