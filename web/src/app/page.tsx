import Footer from "@/components/Footer";
import InverseTool from "@/components/InverseTool";
import Nav from "@/components/Nav";
import Solver from "@/components/Solver";
import { site } from "@/lib/site";

export default function Home() {
  return (
    <>
      <Nav />
      <main className="mx-auto w-full max-w-4xl flex-1 px-6">
        <section className="pb-8 pt-12 sm:pb-10 sm:pt-16">
          <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">{site.title}</h1>
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-muted">
            Finds the smallest non-negative x that satisfies every congruence, or shows why no x exists.
          </p>
        </section>

        <div className="pb-20">
          <Solver />
          <InverseTool />
        </div>
      </main>
      <Footer />
    </>
  );
}
