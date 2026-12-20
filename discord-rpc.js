'use strict';

const crypto = require('node:crypto');
const https = require('node:https');
const net = require('node:net');

const MAX_FRAME_SIZE = 1024 * 1024;
const VOICE_EVENTS = [
  'VOICE_STATE_CREATE',
  'VOICE_STATE_UPDATE',
  'VOICE_STATE_DELETE',
  'SPEAKING_START',
  'SPEAKING_STOP'
];

const encodeFrame = (opcode, payload) => {
  const body = Buffer.from(JSON.stringify(payload));
  const header = Buffer.alloc(8);
  header.writeUInt32LE(opcode, 0);
  header.writeUInt32LE(body.length, 4);
  return Buffer.concat([header, body]);
};

class FrameParser {
  constructor() {
    this.buffer = Buffer.alloc(0);
  }

  push(chunk) {
    this.buffer = Buffer.concat([this.buffer, chunk]);
    const frames = [];
    while (this.buffer.length >= 8) {
      const opcode = this.buffer.readUInt32LE(0);
      const length = this.buffer.readUInt32LE(4);
      if (length > MAX_FRAME_SIZE) throw new Error('Discord RPC frame exceeded the size limit.');
      if (this.buffer.length < 8 + length) break;
      const body = this.buffer.subarray(8, 8 + length).toString('utf8');
      this.buffer = this.buffer.subarray(8 + length);
      let payload;
      try { payload = JSON.parse(body); }
      catch { throw new Error('Discord RPC sent an invalid frame.'); }
      frames.push({ opcode, payload });
    }
    return frames;
  }
}

const makePkce = () => {
  const verifier = crypto.randomBytes(48).toString('base64url');
  const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');
  return { verifier, challenge };
};

const withTimeout = (promise, ms, message) => new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error(message)), ms);
  promise.then(
    value => { clearTimeout(timer); resolve(value); },
    error => { clearTimeout(timer); reject(error); }
  );
});

const postToken = values => new Promise((resolve, reject) => {
  const body = new URLSearchParams(values).toString();
  const request = https.request({
    hostname: 'discord.com',
    path: '/api/v10/oauth2/token',
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'Content-Length': Buffer.byteLength(body)
    },
    timeout: 10000
  }, response => {
    let raw = '';
    response.setEncoding('utf8');
    response.on('data', chunk => {
      raw += chunk;
      if (raw.length > 65536) request.destroy(new Error('Discord token response was too large.'));
    });
    response.on('end', () => {
      let data;
      try { data = JSON.parse(raw); }
      catch { return reject(new Error('Discord returned an invalid token response.')); }
      if (response.statusCode < 200 || response.statusCode >= 300) {
        return reject(new Error(data.error_description || data.message || 'Discord authorization failed.'));
      }
      resolve(data);
    });
  });
  request.on('timeout', () => request.destroy(new Error('Discord authorization timed out.')));
  request.on('error', reject);
  request.end(body);
});

const voiceUser = (user = {}, voice = {}, nick = '') => {
  user = user && typeof user === 'object' ? user : {};
  voice = voice && typeof voice === 'object' ? voice : {};
  return {
    id: String(user.id || ''),
    username: String(user.username || 'Unknown user').slice(0, 100),
    nick: String(nick || user.username || 'Unknown user').slice(0, 100),
    avatar: /^[a-zA-Z0-9_]{1,64}$/.test(user.avatar || '') ? user.avatar : '',
    mute: !!voice.mute,
    selfMute: !!voice.self_mute,
    deaf: !!voice.deaf,
    selfDeaf: !!voice.self_deaf,
    speaking: false
  };
};

class DiscordRpc {
  constructor({ loadToken, saveToken, clearToken, onUpdate = () => {}, pipePaths } = {}) {
    this.loadToken = loadToken || (() => '');
    this.saveToken = saveToken || (() => {});
    this.clearToken = clearToken || (() => {});
    this.onUpdate = onUpdate;
    this.pipePaths = pipePaths || Array.from({ length: 10 }, (_, i) => `\\\\.\\pipe\\discord-ipc-${i}`);
    this.socket = null;
    this.parser = new FrameParser();
    this.nonce = 0;
    this.pending = new Map();
    this.ready = null;
    this.clientId = '';
    this.redirectUri = '';
    this.channelId = '';
    this.status = {
      connected: false,
      authorized: false,
      connecting: false,
      error: '',
      channel: null,
      users: [],
      voiceSettings: { mute: false, deaf: false }
    };
  }

  getStatus() {
    return {
      ...this.status,
      channel: this.status.channel ? { ...this.status.channel } : null,
      users: this.status.users.map(user => ({ ...user })),
      voiceSettings: { ...this.status.voiceSettings }
    };
  }

  _update(patch) {
    this.status = { ...this.status, ...patch };
    this.onUpdate(this.getStatus());
  }

  _pipeConnect(pipePath) {
    return new Promise((resolve, reject) => {
      const socket = net.createConnection(pipePath);
      const timer = setTimeout(() => {
        socket.destroy();
        reject(new Error('Discord IPC connection timed out.'));
      }, 4000);
      const onError = error => {
        clearTimeout(timer);
        socket.destroy();
        reject(error);
      };
      socket.once('connect', () => {
        clearTimeout(timer);
        socket.removeListener('error', onError);
        this.socket = socket;
        this.parser = new FrameParser();
        socket.on('data', chunk => this._read(chunk));
        socket.on('error', error => this._lost(error));
        socket.on('close', () => this._lost(new Error('Discord IPC connection closed.')));
        resolve();
      });
      socket.once('error', onError);
    });
  }

  async _open() {
    if (this.socket && !this.socket.destroyed) return;
    let lastError;
    for (const pipePath of this.pipePaths) {
      try {
        await this._pipeConnect(pipePath);
        this.ready = {};
        this.ready.promise = new Promise((resolve, reject) => {
          this.ready.resolve = resolve;
          this.ready.reject = reject;
        });
        this.socket.write(encodeFrame(0, { v: 1, client_id: this.clientId }));
        await withTimeout(this.ready.promise, 5000, 'Discord RPC handshake timed out.');
        this._update({ connected: true, error: '' });
        return;
      } catch (error) {
        lastError = error;
        this._closeSocket();
      }
    }
    throw new Error(lastError?.code === 'ENOENT' || lastError?.code === 'ECONNREFUSED'
      ? 'Open the official Discord desktop app, then connect again.'
      : lastError?.message || 'Could not connect to Discord.');
  }

  _read(chunk) {
    try {
      for (const frame of this.parser.push(chunk)) {
        if (frame.opcode === 2) {
          this._lost(new Error('Discord closed its RPC connection.'));
          continue;
        }
        if (frame.opcode === 3) {
          if (this.socket && !this.socket.destroyed) this.socket.write(encodeFrame(4, frame.payload));
          continue;
        }
        if (frame.opcode !== 1) continue;
        const message = frame.payload;
        if (message.evt === 'READY' && this.ready) this.ready.resolve(message);
        if (message.nonce && this.pending.has(String(message.nonce))) {
          const pending = this.pending.get(String(message.nonce));
          this.pending.delete(String(message.nonce));
          clearTimeout(pending.timer);
          if (message.evt === 'ERROR' || message.cmd === 'ERROR') {
            pending.reject(new Error(message.data?.message || 'Discord rejected the RPC command.'));
          } else {
            pending.resolve(message.data || {});
          }
        } else if (message.cmd === 'DISPATCH' && message.evt) {
          this._dispatch(message.evt, message.data || {}).catch(error => {
            this._update({ error: error.message || 'Discord voice state could not be updated.' });
          });
        }
      }
    } catch (error) {
      this._lost(error);
    }
  }

  _command(cmd, args, evt) {
    if (!this.socket || this.socket.destroyed) return Promise.reject(new Error('Discord is not connected.'));
    const nonce = String(++this.nonce);
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(nonce);
        reject(new Error(`Discord did not answer ${cmd}.`));
      }, 10000);
      this.pending.set(nonce, { resolve, reject, timer });
      const payload = { cmd, nonce };
      if (args) payload.args = args;
      if (evt) payload.evt = evt;
      try { this.socket.write(encodeFrame(1, payload)); }
      catch (error) {
        clearTimeout(timer);
        this.pending.delete(nonce);
        reject(error);
      }
    });
  }

  async _authorize() {
    const { verifier, challenge } = makePkce();
    const state = crypto.randomBytes(24).toString('hex');
    const result = await this._command('AUTHORIZE', {
      client_id: this.clientId,
      scopes: ['rpc', 'rpc.voice.read', 'rpc.voice.write'],
      response_type: 'code',
      code_challenge: challenge,
      code_challenge_method: 'S256',
      state
    });
    if (!result.code) throw new Error('Discord authorization was cancelled or returned no code.');
    if (result.state && result.state !== state) throw new Error('Discord authorization state did not match.');
    const token = await postToken({
      grant_type: 'authorization_code',
      client_id: this.clientId,
      code: result.code,
      redirect_uri: this.redirectUri,
      code_verifier: verifier
    });
    if (!token.access_token) throw new Error('Discord did not return an access token.');
    this.saveToken(token.access_token);
    await this._authenticate(token.access_token);
  }

  async _authenticate(accessToken) {
    await this._command('AUTHENTICATE', { access_token: accessToken });
    this._update({ authorized: true, error: '' });
    await this._command('SUBSCRIBE', undefined, 'VOICE_CHANNEL_SELECT');
    await this._command('SUBSCRIBE', undefined, 'VOICE_SETTINGS_UPDATE');
    const channel = await this._command('GET_SELECTED_VOICE_CHANNEL');
    await this._setChannel(channel && channel.id ? channel : null);
    const settings = await this._command('GET_VOICE_SETTINGS');
    this._setVoiceSettings(settings);
  }

  async connect({ clientId, redirectUri, authorize = false } = {}) {
    if (clientId !== undefined) this.clientId = String(clientId).trim();
    if (redirectUri !== undefined) this.redirectUri = String(redirectUri).trim();
    if (!/^\d{15,22}$/.test(this.clientId)) {
      const error = 'Enter a valid Discord application Client ID in Nib Settings.';
      this._update({ error });
      return { ok: false, error };
    }
    if (!this.redirectUri || !/^https?:\/\//i.test(this.redirectUri)) {
      const error = 'Enter the redirect URI registered for your Discord application.';
      this._update({ error });
      return { ok: false, error };
    }
    if (this.status.connecting) return { ok: false, error: 'Discord connection is already in progress.' };
    this._update({ connecting: true, error: '' });
    try {
      await this._open();
      if (authorize) {
        await this._authorize();
      } else {
        const token = this.loadToken();
        if (!token) {
          const error = 'Connect Discord to authorize Nib.';
          this._update({ authorized: false, error });
          return { ok: false, error };
        }
        try { await this._authenticate(token); }
        catch (error) {
          this.clearToken();
          const message = 'Discord authorization expired. Connect again to reauthorize Nib.';
          this._update({ authorized: false, error: message });
          return { ok: false, error: message };
        }
      }
      return { ok: true, status: this.getStatus() };
    } catch (error) {
      this._update({ error: error.message || 'Discord connection failed.' });
      return { ok: false, error: error.message || 'Discord connection failed.' };
    } finally {
      this._update({ connecting: false });
    }
  }

  async _setChannel(channel) {
    if (this.channelId && this.channelId !== channel?.id) {
      for (const event of VOICE_EVENTS) {
        try { await this._command('UNSUBSCRIBE', { channel_id: this.channelId }, event); }
        catch (error) {
          this._update({ error: `Discord voice subscription cleanup failed: ${error.message}` });
        }
      }
    }
    this.channelId = channel?.id || '';
    if (!channel || !this.channelId) {
      this._update({ channel: null, users: [] });
      return;
    }
    const users = new Map();
    for (const item of Array.isArray(channel.voice_states) ? channel.voice_states : []) {
      const user = voiceUser(item.user, item.voice_state, item.nick);
      if (user.id) users.set(user.id, user);
    }
    this._update({
      channel: { id: this.channelId, name: String(channel.name || 'Voice channel').slice(0, 100) },
      users: [...users.values()]
    });
    for (const event of VOICE_EVENTS) {
      await this._command('SUBSCRIBE', { channel_id: this.channelId }, event);
    }
  }

  _setVoiceSettings(settings = {}) {
    const current = this.status.voiceSettings;
    this._update({
      voiceSettings: {
        mute: typeof settings.mute === 'boolean' ? settings.mute : current.mute,
        deaf: typeof settings.deaf === 'boolean' ? settings.deaf : current.deaf
      }
    });
  }

  async setVoiceSetting(key, value) {
    if (!this.status.authorized) return { ok: false, error: 'Connect Discord before using voice controls.' };
    if (!['mute', 'deaf'].includes(key) || typeof value !== 'boolean') {
      return { ok: false, error: 'Invalid Discord voice setting.' };
    }
    try {
      const response = await this._command('SET_VOICE_SETTINGS', { [key]: value });
      this._setVoiceSettings({ ...response, [key]: typeof response[key] === 'boolean' ? response[key] : value });
      return { ok: true, status: this.getStatus() };
    } catch (error) {
      this._update({ error: error.message || 'Discord voice setting could not be changed.' });
      return { ok: false, error: error.message || 'Discord voice setting could not be changed.' };
    }
  }

  async _dispatch(event, data) {
    if (event === 'VOICE_CHANNEL_SELECT') {
      const channel = await this._command('GET_SELECTED_VOICE_CHANNEL');
      await this._setChannel(channel && channel.id ? channel : null);
      return;
    }
    if (event === 'VOICE_SETTINGS_UPDATE') {
      this._setVoiceSettings(data);
      return;
    }
    if (event === 'VOICE_STATE_CREATE' || event === 'VOICE_STATE_UPDATE') {
      const next = voiceUser(data.user, data.voice_state, data.nick);
      if (!next.id) return;
      const users = new Map(this.status.users.map(user => [user.id, user]));
      const previous = users.get(next.id);
      users.set(next.id, { ...previous, ...next, speaking: previous?.speaking || false });
      this._update({ users: [...users.values()] });
      return;
    }
    if (event === 'VOICE_STATE_DELETE') {
      const id = String(data.user?.id || data.user_id || '');
      this._update({ users: this.status.users.filter(user => user.id !== id) });
      return;
    }
    if (event === 'SPEAKING_START' || event === 'SPEAKING_STOP') {
      const id = String(data.user_id || '');
      this._update({
        users: this.status.users.map(user => user.id === id
          ? { ...user, speaking: event === 'SPEAKING_START' }
          : user)
      });
    }
  }

  _lost(error) {
    if (!this.socket) return;
    this._closeSocket();
    this.channelId = '';
    this._update({
      connected: false,
      authorized: false,
      connecting: false,
      channel: null,
      users: [],
      error: error.message || 'Discord disconnected.'
    });
  }

  _closeSocket() {
    const socket = this.socket;
    this.socket = null;
    for (const pending of this.pending.values()) {
      clearTimeout(pending.timer);
      pending.reject(new Error('Discord disconnected.'));
    }
    this.pending.clear();
    if (this.ready?.reject) this.ready.reject(new Error('Discord disconnected.'));
    this.ready = null;
    if (socket && !socket.destroyed) socket.destroy();
  }

  disconnect() {
    this._closeSocket();
    this.channelId = '';
    this.clearToken();
    this._update({
      connected: false,
      authorized: false,
      connecting: false,
      channel: null,
      users: [],
      voiceSettings: { mute: false, deaf: false },
      error: ''
    });
    return { ok: true, status: this.getStatus() };
  }

  close() {
    this._closeSocket();
    this.channelId = '';
    this._update({
      connected: false,
      authorized: false,
      connecting: false,
      channel: null,
      users: [],
      voiceSettings: { mute: false, deaf: false }
    });
  }
}

module.exports = { createDiscordRpc: options => new DiscordRpc(options), encodeFrame, FrameParser, makePkce, voiceUser };
