export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center px-6 py-16">
      <p className="text-sm font-semibold uppercase tracking-[0.18em] text-slate-500">
        GetMeALead
      </p>
      <h1 className="mt-4 text-4xl font-semibold tracking-tight text-slate-950">
        Lead intake service is ready.
      </h1>
      <p className="mt-4 max-w-xl text-base leading-7 text-slate-600">
        The Meta webhook endpoint is available at <code>/api/webhooks/meta</code>.
        Configure the environment variables and apply the Supabase migration to start receiving leads.
      </p>
    </main>
  );
}