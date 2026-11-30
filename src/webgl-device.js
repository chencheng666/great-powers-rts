import { WebGLRenderer } from 'three';
import { contextLossMessage } from './render-recovery.js';

export function graphicsDeviceOptions(options) {
  const canvas = options.canvas ?? document.createElement('canvas');
  // 保持 Three 的透明通道约定，用同一块画布探测，避免额外占用图形上下文。
  const attributes = { alpha: true, antialias: options.antialias, preserveDrawingBuffer: options.preserveDrawingBuffer, powerPreference: options.powerPreference ?? 'default' };
  let gl = canvas.getContext('webgl2', attributes);
  if (!gl && (attributes.antialias || attributes.powerPreference !== 'default')) {
    attributes.antialias = false;
    attributes.powerPreference = 'default';
    gl = canvas.getContext('webgl2', attributes);
  }
  if (!gl) {
    const error = new Error('浏览器未能创建 WebGL 2 图形上下文');
    error.code = 'webgl-unavailable';
    throw error;
  }
  if (gl.isContextLost()) throw new Error(contextLossMessage);
  let precision = 'lowp';
  for (const [level, format] of [['highp', gl.HIGH_FLOAT], ['mediump', gl.MEDIUM_FLOAT]]) {
    if (gl.getShaderPrecisionFormat(gl.VERTEX_SHADER, format)?.precision > 0 &&
        gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, format)?.precision > 0) {
      precision = level;
      break;
    }
  }
  if (gl.isContextLost()) throw new Error(contextLossMessage);
  return { ...options, canvas, antialias: attributes.antialias, powerPreference: attributes.powerPreference, precision };
}

export function createGameRenderer(options) {
  const device = graphicsDeviceOptions(options);
  try {
    return new WebGLRenderer(device);
  } catch (error) {
    // 部分驱动在探测与初始化之间丢失设备或开始返回空精度表。
    if (device.canvas.getContext('webgl2')?.isContextLost()) throw new Error(contextLossMessage);
    if (device.precision !== 'lowp' && error instanceof TypeError && /precision/i.test(error.message)) {
      return new WebGLRenderer({ ...device, precision: 'lowp' });
    }
    throw error;
  }
}
