import { useQuery, useMutation, type UseQueryOptions, type UseMutationOptions } from '@tanstack/react-query';
import type { ApiError } from '@/api/errors';

/**
 * TanStack Query 包装。
 *
 * 用法：
 *   const q = useApiQuery(['patients', id], () => patientApi.get(id));
 *   const mut = useApiMutation((data: FormData) => patientApi.update(data));
 */
export function useApiQuery<TData, TError = ApiError>(
  key: readonly unknown[],
  fn: () => Promise<TData>,
  opts?: Omit<UseQueryOptions<TData, TError, TData, readonly unknown[]>, 'queryKey' | 'queryFn'>,
) {
  return useQuery<TData, TError, TData, readonly unknown[]>({
    queryKey: key,
    queryFn: fn,
    ...opts,
  });
}

export function useApiMutation<TData, TVars = void, TError = ApiError>(
  fn: (vars: TVars) => Promise<TData>,
  opts?: UseMutationOptions<TData, TError, TVars>,
) {
  return useMutation<TData, TError, TVars>({
    mutationFn: fn,
    ...opts,
  });
}
