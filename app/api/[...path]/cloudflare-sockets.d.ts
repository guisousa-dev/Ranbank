// Tipos mínimos do módulo de conexões TCP da Cloudflare, usado só pelo envio de e-mail (mailer.ts).
declare module "cloudflare:sockets" {
  type SocketOptions = { secureTransport?: "off" | "on" | "starttls"; allowHalfOpen?: boolean };
  type Socket = {
    readable: ReadableStream<Uint8Array>;
    writable: WritableStream<Uint8Array>;
    closed: Promise<void>;
    close(): Promise<void>;
    startTls(): Socket;
  };
  export function connect(address: { hostname: string; port: number }, options?: SocketOptions): Socket;
}
