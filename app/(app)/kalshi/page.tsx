import { UploadForm } from "./upload-form";
import { deleteUploadAction, recentUploads } from "./actions";

export const dynamic = "force-dynamic";

export default async function KalshiPage() {
  const uploads = await recentUploads();

  return (
    <div className="flex flex-col gap-6">
      <header>
        <p className="text-xs font-medium uppercase tracking-widest text-zinc-500">
          Kalshi
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
          CSV uploads
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-zinc-500">
          Download the &ldquo;Your Activity&rdquo; CSV from Kalshi and drop it here.
          Re-upload anytime — the same file is a no-op and newer supersets
          just add the new rows.
        </p>
      </header>

      <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <UploadForm />
      </section>

      <section className="rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <header className="border-b border-zinc-200 px-5 py-3 dark:border-zinc-800">
          <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
            Past uploads
          </h2>
        </header>
        {uploads.length === 0 ? (
          <div className="p-8 text-center text-sm text-zinc-500">
            No uploads yet.
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead className="text-left text-xs uppercase tracking-wide text-zinc-500">
              <tr>
                <th className="px-5 py-2 font-medium">File</th>
                <th className="px-5 py-2 font-medium">Rows</th>
                <th className="px-5 py-2 font-medium">Uploaded</th>
                <th className="px-5 py-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {uploads.map((u) => (
                <tr key={u.id}>
                  <td className="px-5 py-3 font-mono text-xs text-zinc-700 dark:text-zinc-300">
                    {u.filename}
                  </td>
                  <td className="px-5 py-3 text-zinc-700 dark:text-zinc-300">
                    {u.rowCount}
                  </td>
                  <td className="px-5 py-3 text-zinc-500">
                    {new Date(u.uploadedAt).toLocaleString()}
                  </td>
                  <td className="px-5 py-3 text-right">
                    <form action={deleteUploadAction}>
                      <input type="hidden" name="id" value={u.id} />
                      <button
                        type="submit"
                        className="text-xs font-medium text-red-600 hover:underline dark:text-red-400"
                      >
                        Remove
                      </button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
