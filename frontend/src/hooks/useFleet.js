import { keyHeader } from '../lib/idempotency'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { shipOwnerLogoApi, vesselPhotoApi } from '../api/fleetApi'

// Tàu và đối tác (ship owner): đọc, ghi, xoá mềm. Mọi thay đổi làm mới danh sách và lookup.
export function useFleetList(key, resourceApi, params, options = {}) {
  return useQuery({
    queryKey: ['fleet', key, 'list', params],
    queryFn: () => resourceApi.list(params),
    placeholderData: (previous) => previous,
    ...options,
  })
}

export function useFleetItem(key, resourceApi, id) {
  return useQuery({
    queryKey: ['fleet', key, 'item', id],
    queryFn: () => resourceApi.get(id),
    enabled: !!id,
  })
}

export function useFleetMutations(resourceApi) {
  const queryClient = useQueryClient()
  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['fleet'] })
    queryClient.invalidateQueries({ queryKey: ['lookup'] })
  }
  // requestKey: mã yêu cầu của lần mở form thêm mới (lib/idempotency.js), chống tạo trùng khi bấm lại.
  const save = useMutation({
    mutationFn: ({ id, requestKey, ...values }) =>
      id ? resourceApi.update(id, values) : resourceApi.create(values, requestKey ? keyHeader(requestKey) : undefined),
    onSuccess: refresh,
  })
  const remove = useMutation({ mutationFn: (id) => resourceApi.remove(id), onSuccess: refresh })
  const restore = useMutation({ mutationFn: (id) => resourceApi.restore(id), onSuccess: refresh })
  return { save, remove, restore }
}

export function readAsDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

// Logo đối tác dạng data URL (ảnh cần token nên không gắn thẳng vào <img src>). Trả undefined khi chưa có logo.
// Ảnh tàu đã lưu (data URL), đổi khi photo_updated_at đổi.
export function useVesselPhoto(vessel, size = 'full') {
  const { data } = useQuery({
    queryKey: ['fleet', 'vessel-photo', vessel?.id, vessel?.photo_updated_at, size],
    queryFn: () => vesselPhotoApi.get(vessel.id, size).then(readAsDataUrl),
    enabled: !!vessel?.id && !!vessel?.has_photo,
    staleTime: Infinity,
    gcTime: 30 * 60 * 1000,
    retry: false,
  })
  return vessel?.has_photo ? data : undefined
}

export function usePartnerLogo(owner, size = 'full') {
  const { data } = useQuery({
    queryKey: ['fleet', 'logo', owner?.id, owner?.logo_updated_at, size],
    queryFn: () => shipOwnerLogoApi.get(owner.id, size).then(readAsDataUrl),
    enabled: !!owner?.id && !!owner?.has_logo,
    staleTime: Infinity,
    gcTime: 30 * 60 * 1000,
    retry: false,
  })
  return owner?.has_logo ? data : undefined
}
