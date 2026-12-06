(() => {
  'use strict';

  const PEER_PREFIX = 'neontetris-v1-';
  const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

  function generateRoomCode() {
    let code = '';
    for (let i = 0; i < 4; i++) {
      code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    }
    return code;
  }

  function normalizeRoomCode(input) {
    return String(input || '')
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 6);
  }

  class MultiplayerClient {
    constructor(callbacks = {}) {
      this.cb = callbacks;
      this.peer = null;
      this.conn = null;
      this.isHost = false;
      this.roomCode = '';
      this.connected = false;
    }

    isAvailable() {
      return typeof window.Peer === 'function';
    }

    getInviteUrl() {
      const url = new URL(window.location.href);
      url.searchParams.set('room', this.roomCode);
      return url.toString();
    }

    createRoom(retryCount = 0) {
      if (!this.isAvailable()) {
        this.cb.onError?.('通信ライブラリの読み込みに失敗しました。ネット接続を確認してください。');
        return;
      }
      this.disconnect(true);
      this.isHost = true;
      this.roomCode = generateRoomCode();
      const peerId = PEER_PREFIX + this.roomCode;

      this.cb.onStatus?.('ルームを作成中...');

      try {
        this.peer = new window.Peer(peerId, { debug: 0 });
      } catch (err) {
        this.cb.onError?.('接続の初期化に失敗しました。');
        return;
      }

      this.peer.on('open', () => {
        this.cb.onRoomReady?.(this.roomCode, this.getInviteUrl());
      });

      this.peer.on('connection', (conn) => {
        // Only allow 1 opponent
        if (this.conn && this.connected) {
          conn.on('open', () => {
            conn.send({ type: 'full' });
            setTimeout(() => conn.close(), 150);
          });
          return;
        }
        this._attachConnection(conn);
      });

      this.peer.on('error', (err) => {
        if (err.type === 'unavailable-id' && retryCount < 3) {
          this.createRoom(retryCount + 1);
          return;
        }
        this._handlePeerError(err);
      });

      this.peer.on('disconnected', () => {
        if (!this.connected) {
          this.cb.onStatus?.('シグナリングサーバーと再接続中...');
          this.peer?.reconnect();
        }
      });
    }

    joinRoom(rawCode) {
      if (!this.isAvailable()) {
        this.cb.onError?.('通信ライブラリの読み込みに失敗しました。ネット接続を確認してください。');
        return;
      }
      const code = normalizeRoomCode(rawCode);
      if (code.length < 4) {
        this.cb.onError?.('4文字のルームコードを入力してください。');
        return;
      }

      this.disconnect(true);
      this.isHost = false;
      this.roomCode = code;
      this.cb.onStatus?.(`ルーム ${code} に接続中...`);

      try {
        this.peer = new window.Peer(undefined, { debug: 0 });
      } catch (err) {
        this.cb.onError?.('接続の初期化に失敗しました。');
        return;
      }

      this.peer.on('open', () => {
        const conn = this.peer.connect(PEER_PREFIX + code, { reliable: true });
        this._attachConnection(conn);
      });

      this.peer.on('error', (err) => {
        this._handlePeerError(err);
      });
    }

    _attachConnection(conn) {
      this.conn = conn;

      conn.on('open', () => {
        this.connected = true;
        this.cb.onConnected?.({ isHost: this.isHost, roomCode: this.roomCode });
      });

      conn.on('data', (data) => {
        if (!data || typeof data !== 'object') return;
        if (data.type === 'full') {
          this.cb.onError?.('このルームはすでに満員です。');
          this.disconnect(true);
          return;
        }
        this.cb.onMessage?.(data);
      });

      conn.on('close', () => {
        const wasConnected = this.connected;
        this.connected = false;
        this.conn = null;
        if (wasConnected) {
          this.cb.onDisconnect?.('相手との接続が切れました。');
        }
      });

      conn.on('error', () => {
        this.cb.onError?.('通信エラーが発生しました。');
      });
    }

    _handlePeerError(err) {
      const type = err?.type || '';
      if (type === 'peer-unavailable') {
        this.cb.onError?.('ルームが見つかりません。コードを確認してください。');
      } else if (type === 'network' || type === 'server-error' || type === 'socket-error') {
        this.cb.onError?.('サーバーに接続できませんでした。ネットワークを確認してください。');
      } else {
        this.cb.onError?.('接続に失敗しました。もう一度お試しください。');
      }
    }

    send(payload) {
      if (this.conn && this.connected) {
        try {
          this.conn.send(payload);
        } catch (_) {}
      }
    }

    disconnect(silent = false) {
      this.connected = false;
      if (this.conn) {
        try {
          this.conn.close();
        } catch (_) {}
        this.conn = null;
      }
      if (this.peer) {
        try {
          this.peer.destroy();
        } catch (_) {}
        this.peer = null;
      }
      if (!silent) {
        this.cb.onDisconnect?.('ルームを退出しました。');
      }
    }
  }

  window.MultiplayerClient = MultiplayerClient;
})();
