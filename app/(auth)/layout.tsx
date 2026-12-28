import Logo from '@/components/ui/Logo'

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col px-5 py-5 sm:px-8">
      <Logo />
      <main className="flex flex-1 items-center justify-center pb-20">
        <div className="card w-full max-w-sm p-7">{children}</div>
      </main>
    </div>
  )
}
