// Minimal typing for socket.io-client v2 (no official types for this version).
declare module 'socket.io-client' {
  interface Socket {
    on(event: string, cb: (...args: unknown[]) => void): Socket;
    off(event: string, cb?: (...args: unknown[]) => void): Socket;
    emit(event: string, ...args: unknown[]): Socket;
    close(): Socket;
    connected: boolean;
  }
  interface ConnectOpts {
    path?: string;
    transports?: string[];
    query?: Record<string, string>;
    reconnection?: boolean;
    reconnectionDelay?: number;
    reconnectionDelayMax?: number;
    timeout?: number;
    autoConnect?: boolean;
  }
  function io(uri: string, opts?: ConnectOpts): Socket;
  export default io;
}
