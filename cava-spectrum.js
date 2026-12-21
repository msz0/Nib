'use strict';

const { spawn: defaultSpawn } = require('node:child_process');

const DEFAULT_BAR_COUNT = 24;
const DEFAULT_MAX_VALUE = 100;
const DEFAULT_MAX_FRAME_BYTES = 4096;

function createCavaSpectrum(options = {}) {
  const {
    executable,
    args = [],
    spawn = defaultSpawn,
    onFrame = () => {},
    onError = () => {},
    barCount = DEFAULT_BAR_COUNT,
    maxValue = DEFAULT_MAX_VALUE,
    maxFrameBytes = DEFAULT_MAX_FRAME_BYTES,
    cwd,
    env,
  } = options;

  if (typeof executable !== 'string' || executable.length === 0) {
    throw new TypeError('executable must be a non-empty path');
  }
  if (!Array.isArray(args) || !args.every((arg) => typeof arg === 'string')) {
    throw new TypeError('args must be an array of strings');
  }
  if (typeof spawn !== 'function' || typeof onFrame !== 'function' || typeof onError !== 'function') {
    throw new TypeError('spawn, onFrame, and onError must be functions');
  }
  if (!Number.isInteger(barCount) || barCount < 1 || barCount > 256) {
    throw new RangeError('barCount must be an integer between 1 and 256');
  }
  if (!Number.isFinite(maxValue) || maxValue <= 0) {
    throw new RangeError('maxValue must be a positive finite number');
  }
  if (!Number.isInteger(maxFrameBytes) || maxFrameBytes < 1) {
    throw new RangeError('maxFrameBytes must be a positive integer');
  }

  let child;
  let buffer = '';
  let stopped = false;
  let childEnded = false;
  let frameOverflow = false;

  const reportError = (error) => {
    try {
      onError(error instanceof Error ? error : new Error(String(error)));
    } catch (_) {
      // Consumer callbacks must not disrupt child-process cleanup or parsing.
    }
  };

  const parseFrame = (rawFrame) => {
    const frame = rawFrame.trim();
    if (!frame) return;

    const fields = frame.split(';');
    if (fields[fields.length - 1] === '') fields.pop();
    if (fields.length !== barCount) {
      reportError(new Error(`Invalid CAVA frame: expected ${barCount} bars, received ${fields.length}`));
      return;
    }

    const values = [];
    for (const field of fields) {
      const token = field.trim();
      if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(token)) {
        reportError(new Error('Invalid CAVA frame: bar values must be finite non-negative numbers'));
        return;
      }
      const value = Number(token);
      if (!Number.isFinite(value) || value > maxValue) {
        reportError(new Error(`Invalid CAVA frame: bar values must be between 0 and ${maxValue}`));
        return;
      }
      values.push(value);
    }

    try {
      onFrame(values);
    } catch (error) {
      reportError(error);
    }
  };

  const handleData = (chunk) => {
    if (stopped) return;
    const text = Buffer.isBuffer(chunk) ? chunk.toString('utf8') : String(chunk);

    for (const char of text) {
      if (char === '\n') {
        if (!frameOverflow) parseFrame(buffer);
        buffer = '';
        frameOverflow = false;
        continue;
      }

      if (frameOverflow) continue;
      if (Buffer.byteLength(buffer + char, 'utf8') > maxFrameBytes) {
        buffer = '';
        frameOverflow = true;
        reportError(new Error(`Invalid CAVA frame: exceeds ${maxFrameBytes} bytes`));
      } else {
        buffer += char;
      }
    }
  };

  const markEnded = () => {
    childEnded = true;
    buffer = '';
    frameOverflow = false;
  };

  const handleChildError = (error) => {
    if (stopped) return;
    stopped = true;
    markEnded();
    cleanupListeners();
    reportError(error);
  };

  const handleClose = (code, signal) => {
    if (childEnded) return;
    markEnded();
    if (stopped) return;
    stopped = true;
    cleanupListeners();
    reportError(new Error(`CAVA process exited unexpectedly with ${signal ? `signal ${signal}` : `code ${code}`}`));
  };

  const cleanupListeners = () => {
    if (!child) return;
    child.stdout?.removeListener('data', handleData);
    child.removeListener('error', handleChildError);
    child.removeListener('close', handleClose);
  };

  try {
    child = spawn(executable, args, {
      cwd,
      env,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'ignore'],
    });
  } catch (error) {
    stopped = true;
    reportError(error);
  }

  if (child) {
    if (!child.stdout || typeof child.stdout.on !== 'function') {
      stopped = true;
      reportError(new Error('CAVA process stdout is not readable'));
      try {
        child.kill();
      } catch (_) {
        // The child may already have exited.
      }
    } else {
      child.stdout.on('data', handleData);
      child.on('error', handleChildError);
      child.on('close', handleClose);
    }
  }

  return {
    stop() {
      if (stopped) return;
      stopped = true;
      buffer = '';
      frameOverflow = false;
      cleanupListeners();
      if (child && !childEnded && typeof child.kill === 'function') {
        try {
          child.kill();
        } catch (error) {
          reportError(error);
        }
      }
    },
    get stopped() {
      return stopped;
    },
    child,
  };
}

module.exports = { createCavaSpectrum };
