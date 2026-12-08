import { io } from 'socket.io-client';

import { PUBLIC_BACKEND_URL } from '@/api/config';

// Сокет іде з браузера напряму в бекенд, повз rewrites Next.js, тому тут
// потрібна саме публічна адреса, а не внутрішня BACKEND_URL.
//
// Увага: на бекенді (NestJS) шлюз ще не реалізований — цей клієнт існує
// наперед і нікуди не під'єднається, доки не з'явиться WebSocketGateway.
// Тому autoConnect вимкнений: підключати вручну, коли шлюз буде готовий.
export const socket = io(PUBLIC_BACKEND_URL, {
  autoConnect: false,
});
