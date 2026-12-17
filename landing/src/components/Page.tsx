import { ClosingCta } from "./ClosingCta";
import { Footer } from "./Footer";
import { Header } from "./Header";
import { Hero } from "./Hero";
import { ProvidersGrid } from "./Providers";
import { RecentlyShipped } from "./RecentlyShipped";
import { SameWindow } from "./SameWindow";
import { Workflow } from "./Workflow";

export function Page() {
  return (
    <>
      <Header />
      <main>
        <Hero />
        <Workflow />
        <SameWindow />
        <ProvidersGrid />
        <RecentlyShipped />
        <ClosingCta />
      </main>
      <Footer />
    </>
  );
}
