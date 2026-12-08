/**
 * Full-viewport pages without the site header and footer: the opt-in Systems
 * Universe. Kept outside the public layout's static-only rule because the
 * universe renders whatever `?project=&stage=` asks for on the server, so its
 * links work without JavaScript. Its content still comes from the cache.
 */
export default function ImmersiveLayout({ children }: LayoutProps<"/">) {
  return (
    <main id="main" className="flex flex-1 flex-col">
      {children}
    </main>
  );
}
