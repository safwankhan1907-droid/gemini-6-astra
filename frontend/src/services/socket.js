import { io } from 'socket.io-client';

const getSocketUrl = () => {
  if (process.env.NEXT_PUBLIC_SOCKET_URL) {
    return process.env.NEXT_PUBLIC_SOCKET_URL;
  }
  if (process.env.NEXT_PUBLIC_API_URL) {
    return process.env.NEXT_PUBLIC_API_URL.replace(/\/api\/?$/, '');
  }
  if (typeof window !== 'undefined' && window.location.hostname !== 'localhost') {
    return undefined; // Connects to same Render origin automatically
  }
  return 'http://localhost:5000';
};

let socketInstance = null;

export function getSocket(token) {
  if (!token) return null;

  const socketUrl = getSocketUrl();

  if (!socketInstance) {
    socketInstance = socketUrl
      ? io(socketUrl, {
          auth: { token },
          transports: ['websocket', 'polling'],
          autoConnect: true,
        })
      : io({
          auth: { token },
          transports: ['websocket', 'polling'],
          autoConnect: true,
        });
  } else if (socketInstance.auth?.token !== token) {
    socketInstance.auth = { token };
    socketInstance.disconnect().connect();
  } else if (!socketInstance.connected) {
    socketInstance.connect();
  }

  return socketInstance;
}

export function disconnectSocket() {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }
}
