'use client'

import { useRouter } from 'next/navigation'
import ConfirmButton from '@/components/ui/ConfirmButton'
import { TrashIcon } from '@/components/ui/Icons'

export default function DeleteAndRefresh(props: { path: string; label: string; confirmLabel: string }) {
  const router = useRouter()
  return (
    <ConfirmButton {...props} onDone={() => router.refresh()}>
      <TrashIcon />
    </ConfirmButton>
  )
}
