import { connection } from "next/server";
import { Logo } from "@/components/ui/logo";
import { hasDatabase } from "@/lib/server/db";

/** The centred card used by every page before sign-in. */
export async function AuthCard({
  title,
  text,
  children,
}: {
  title: string;
  text?: string;
  children: React.ReactNode;
}) {
  await connection(); // read the environment when asked, not at build time
  return (
    <main className="grid min-h-dvh place-items-center bg-surface px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex justify-center">
          <Logo height={38} />
        </div>
        <div className="rounded-3xl border border-line bg-paper p-6 shadow-[var(--shadow-soft)] sm:p-8">
          <h1 className="text-xl font-extrabold text-ink">{title}</h1>
          {text && <p className="mt-1.5 text-sm text-muted">{text}</p>}
          <div className="mt-6">
            {hasDatabase() ? (
              children
            ) : (
              <p className="text-sm text-muted">
                База данных ещё не подключена. Вход заработает, когда в настройках хостинга появится
                переменная DATABASE_URL.
              </p>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
