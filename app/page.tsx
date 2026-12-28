"use client";

import Link from "next/link";
import Image from "next/image";
import { ArrowRight, LockKeyhole, Sparkles } from "lucide-react";

export default function Home() {
  return (
    <main className="landing">
      <nav className="nav">
        <Link href="/" className="brand"><Image className="brand-logo" src="/laaloop-logo.png" alt="LaaLoop" width={1152} height={768} priority /></Link>
        <div className="nav-links"><a href="#how">How it works</a><a href="#privacy">Privacy</a></div>
        <Link href="/studio" className="nav-cta">Open booth <ArrowRight size={16} /></Link>
      </nav>
      <section className="hero">
        <div className="hero-copy">
          <div className="eyebrow"><Sparkles size={14} /> A little moment, kept forever</div>
          <h1>Record the moment.<br /><em>Capture the memories.</em></h1>
          <p className="hero-lede">Your camera, your soundtrack, your story. Make playful photo memories and a single shareable video — right in your browser.</p>
          <div className="hero-actions">
            <Link href="/studio" className="primary-button">Start photobooth <ArrowRight size={18} /></Link>
            <Link href="/friends/setup" className="secondary-hero-button"><Sparkles size={17} /> Friends photobooth</Link>
            <a href="#how" className="text-button">How it works</a>
          </div>
          <div className="privacy-line"><LockKeyhole size={15} /> Private by default. Nothing is uploaded.</div>
        </div>
        <div className="hero-visual" aria-label="Example photobooth preview">
          <div className="tape tape-left" />
          <div className="camera-card"><div className="camera-face">
            <div className="camera-light" />
            <div className="mini-photo mini-one">MEMORY<br /><span>01</span></div>
            <div className="mini-photo mini-two">MEMORY<br /><span>02</span></div>
            <div className="face-caption">the best kind of chaos</div>
          </div></div>
          <div className="film-card"><div className="film-perforation">● ● ● ● ●</div><div className="film-frame">LaaLoop 01</div></div>
        </div>
      </section>
      <section className="steps" id="how">
        <div><span>01</span><h3>Step into frame</h3><p>Allow camera access and choose your favorite setup.</p></div>
        <div><span>02</span><h3>Strike a pose</h3><p>Photos arrive automatically with your live video.</p></div>
        <div><span>03</span><h3>Keep the feeling</h3><p>Download the full memory and every photograph.</p></div>
      </section>
      <footer className="footer" id="privacy"><Image className="brand-logo" src="/laaloop-logo.png" alt="LaaLoop" width={1152} height={768} /><p><LockKeyhole size={14} /> Your media stays on this device.</p></footer>
    </main>
  );
}
