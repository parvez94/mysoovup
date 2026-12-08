/** Temporary page for sections that are built in later phases. */
export function PlaceholderPage({ title, description }: { title: string; description: string }) {
  return (
    <div className="pt-2">
      <h1 className="text-4xl font-extrabold md:text-5xl">{title}</h1>
      <p className="mt-3 max-w-xl text-dusk">{description}</p>
    </div>
  );
}

export function NotFoundPage() {
  return <PlaceholderPage title="Page not found" description="This page doesn't exist or was moved. Use the menu to find your way back." />;
}
