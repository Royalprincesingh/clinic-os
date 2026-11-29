import { useMemo } from 'react';
import {
  api,
  apiDelete,
  apiGet,
  apiGetPaginated,
  apiPatch,
  apiPost,
  apiPut,
  extractErrorMessage
} from '@/lib/api';

export function useApi() {
  return useMemo(
    () => ({
      http: api,
      get: apiGet,
      getPaginated: apiGetPaginated,
      post: apiPost,
      patch: apiPatch,
      put: apiPut,
      delete: apiDelete,
      extractErrorMessage
    }),
    []
  );
}
