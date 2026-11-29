import type { TranscriptClient } from '../types';
import { MockClient } from '../mock/client';
import { WebSocketClient } from './ws-client';

export function createTranscriptClient(): TranscriptClient {
  const useMock = process.env.NEXT_PUBLIC_USE_MOCK !== 'false';

  if (useMock) {
    return new MockClient();
  }

  return new WebSocketClient();
}

export { MockClient } from '../mock/client';
export { WebSocketClient } from './ws-client';
