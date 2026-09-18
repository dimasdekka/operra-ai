import Image from "next/image";
import Link from "next/link";
import { RiVoiceprintLine, RiArrowRightLine } from "@remixicon/react";
import { ButtonLink } from "@/components/base/buttons/button";
import SoftAurora from "@/components/ui/soft-aurora";
import { LandingNavigation } from "./landing-navigation";
import { DemoDock } from "./demo-dock";

function DemoLink() {
  return <ButtonLink href="/demo" variant="secondary" leadingIcon={RiVoiceprintLine} className="h-12 rounded-full bg-text-primary px-5 text-background-primary-default">See AI demo</ButtonLink>;
}

export function EditorialLanding() {
  return <main className="operra-editorial min-h-dvh overflow-x-clip bg-background-primary-default text-text-primary" id="home">
    <LandingNavigation />
    <header className="flex h-20 items-center justify-between px-6 lg:px-12">
      <Link href="/" className="flex items-center gap-2 font-serif text-title-1-medium" aria-label="Operra home"><RiVoiceprintLine className="size-8" />operra</Link>
      <nav className="flex items-center gap-5 sm:gap-8" aria-label="Main navigation">
        <a href="#departments" className="hidden text-body-regular sm:block">Five agents</a>
        <Link href="/login" className="text-body-regular">Sign in</Link>
        <ButtonLink href="/login" variant="secondary" className="h-12 rounded-full bg-text-primary px-5 text-background-primary-default">Open workspace</ButtonLink>
      </nav>
    </header>
    <section id="intro" className="relative pt-12 text-center sm:pt-16">
      <h1 className="editorial-hero mx-auto max-w-5xl px-4">A dedicated voice<br />for every team</h1>
      <p className="mx-auto mt-8 max-w-2xl px-6 text-headline-regular">AI agents that listen, understand your business, and help your team take the next step.</p>
      <div className="mt-8 flex justify-center gap-3"><DemoLink /><ButtonLink href="#departments" variant="ghost" className="h-12 rounded-full bg-background-secondary-default px-5">Explore the agents</ButtonLink></div>
      <div className="pointer-events-none mt-6 h-56 w-full overflow-hidden sm:h-72 lg:h-96">
        <SoftAurora
          lightMode
          color1="var(--ribbon-blue)"
          color2="var(--ribbon-gold)"
          brightness={0.6}
          scale={0.8}
          noiseFrequency={1.2}
          noiseAmplitude={2.4}
          bandSpread={0.8}
          layerOffset={4}
          speed={0.35}
          enableMouseInteraction={false}
        />
      </div>
    </section>
    <div id="departments" className="mx-auto flex max-w-6xl flex-wrap justify-around gap-6 px-6 pb-20 text-title-2-medium"><a href="#care">Care</a><a href="#teams">Recruit</a><a href="#teams">Collect</a><a href="#teams">Sales</a><a href="#teams">Procure</a></div>
    <section id="product" className="px-6 py-8 lg:px-12">
      <h2 className="editorial-section max-w-3xl">Give every conversation<br />a useful next step</h2>
      <p className="mt-6 max-w-2xl text-headline-regular">From customer questions to team follow-ups, Operra brings voice, company knowledge, and human oversight together.</p>
      <div id="care" className="mt-16 grid items-stretch gap-12 md:grid-cols-2">
        <div className="flex flex-col justify-center py-8">
          <span className="self-start rounded-full bg-background-secondary-default px-5 py-3 text-body-regular">Customer service</span>
          <h3 className="editorial-section mt-6">Support that starts<br />with listening</h3>
          <div className="mt-16 text-body-regular">
            <p className="border-t border-separator-border py-6">Customers speak naturally. No customer account required.</p>
            <p className="border-t border-separator-border py-6">Care checks the order and refund context.</p>
            <p className="border-t border-separator-border py-6">Serious issues go to your team with the conversation attached.</p>
          </div>
          <ButtonLink href="/care/novatech" variant="ghost" trailingIcon={RiArrowRightLine} className="mt-4 self-start">Try Care</ButtonLink>
        </div>
        <div className="editorial-blue flex min-h-96 items-center justify-center rounded-3xl p-8 lg:min-h-[600px]">
          <div className="flex max-w-sm flex-col gap-3 text-headline-regular">
            <span className="self-start text-caption-1-regular">Illustrative Care conversation</span>
            <p className="ml-10 rounded-3xl bg-background-primary-default p-5">Can you check my refund?</p>
            <p className="mr-6 rounded-3xl bg-background-primary-default/80 p-5">Of course. What’s your name and order number?</p>
            <div className="flex items-center gap-3 rounded-full bg-background-primary-default px-5 py-4"><RiVoiceprintLine className="size-7" />A conversation, not a form.</div>
          </div>
        </div>
      </div>
    </section>
    <section id="teams" className="grid items-center gap-12 px-6 py-16 md:grid-cols-2 lg:px-12">
      <div className="editorial-green flex min-h-96 items-center justify-center rounded-3xl p-10 lg:min-h-[600px]">
        <div className="max-w-sm space-y-4 text-headline-regular"><p className="text-caption-1-regular">Illustrative team workflow</p><p className="rounded-3xl bg-background-primary-default/80 p-5">What should we follow up on?</p><p className="rounded-3xl bg-background-primary-default/80 p-5">Review the context, prepare the next action, and let your team approve it.</p><ButtonLink href="/login" variant="secondary" className="h-12 rounded-full">Open workspace</ButtonLink></div>
      </div>
      <div><span className="inline-block rounded-full bg-background-secondary-default px-5 py-3 text-body-regular">Department agents</span><h2 className="editorial-section mt-6">Different teams.<br />One company context.</h2><div className="mt-12 text-body-regular"><p className="border-t border-separator-border py-6">Collect prepares payment follow-ups for review.</p><p className="border-t border-separator-border py-6">Sales supports lead conversations and next steps.</p><p className="border-t border-separator-border py-6">Recruit and Procure are planned next.</p></div></div>
    </section>
    <section id="demo-tour" className="mx-6 my-16 overflow-hidden rounded-3xl bg-background-secondary-default lg:mx-12">
      <div className="relative flex min-h-[560px] items-end justify-center px-6 pb-16 text-center">
        <Image src="/images/operra-guide.png" alt="Pearlescent glass figure surrounded by floating spheres" fill sizes="100vw" className="object-cover" />
        <div className="relative"><p className="text-headline-regular">AI Demo</p><h2 className="editorial-section mt-4">See Operra in action</h2><p className="mt-4 text-body-regular">Let the guide introduce the product, then explore a real workflow.</p><div className="mt-6"><DemoLink /></div></div>
      </div>
    </section>
    <section id="proof" className="grid gap-12 px-6 py-20 md:grid-cols-[1fr_1.5fr] lg:px-12">
      <div className="space-y-8">{["Add your company knowledge and policies", "Configure your agent and review its boundaries", "Let customers reach Care from your website"].map((text, index) => <div key={text} className="border-b border-separator-border pb-8"><p className="editorial-section">{index + 1}.</p><p className="mt-3 text-headline-regular">{text}</p></div>)}<ButtonLink href="/login" variant="secondary" className="h-12 rounded-full bg-text-primary px-5 text-background-primary-default">Open workspace</ButtonLink></div>
      <div className="flex flex-col justify-center rounded-3xl bg-background-secondary-default p-8 lg:p-16"><h2 className="editorial-section">Your knowledge.<br />Your rules.</h2><p className="mt-8 max-w-lg text-headline-regular text-text-secondary">Give the agent published company context. Keep access and approvals in the hands of your team.</p><div className="mt-12 flex flex-wrap gap-3">{["Company policies", "Agent instructions", "Human handoff"].map(item => <span className="rounded-full bg-background-primary-default px-5 py-3 text-body-regular" key={item}>{item}</span>)}</div><ButtonLink href="/login" variant="ghost" trailingIcon={RiArrowRightLine} className="mt-8 self-start">Manage company knowledge</ButtonLink></div>
    </section>
    <section className="grid gap-4 px-6 pb-24 md:grid-cols-[1.5fr_1fr] lg:px-12">
      <div className="flex flex-col items-center justify-center rounded-3xl bg-background-secondary-default p-10 text-center"><h2 className="editorial-section">Meet your AI workforce</h2><p className="mt-5 text-headline-regular text-text-secondary">Find where voice fits into your company.</p><div className="my-12 flex -space-x-5" aria-hidden="true"><span className="editorial-blue flex size-28 items-center justify-center rounded-full"><RiVoiceprintLine className="size-10" /></span><span className="editorial-green flex size-36 items-center justify-center rounded-full"><RiVoiceprintLine className="size-12" /></span><span className="editorial-blue flex size-28 items-center justify-center rounded-full"><RiVoiceprintLine className="size-10" /></span></div><DemoLink /></div>
      <div className="grid gap-4">{[["Voice first", "Speak naturally, with text available when you need it."], ["Company-specific", "Answers grounded in the context your team provides."], ["People in control", "Review actions and take over when a conversation needs you."]].map(([title, description]) => <article key={title} className="rounded-3xl bg-background-secondary-default p-8"><h3 className="editorial-card">{title}</h3><p className="mt-8 max-w-xs text-body-regular text-text-secondary">{description}</p></article>)}</div>
    </section>
    <footer className="mx-6 flex flex-wrap justify-between gap-6 border-t border-separator-border pb-32 pt-8 text-body-regular lg:mx-12"><p>Operra</p><p>Built for the AssemblyAI Voice Agent Hackathon.</p><Link href="/login">Sign in</Link></footer>
    <DemoDock />
  </main>;
}
