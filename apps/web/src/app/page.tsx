import { Link } from 'react-router-dom';
import { CharacterStage } from '../office/scene/CharacterStage';
import type { AvatarLook } from '../shared/protocol';
const resident: AvatarLook = { model: 'studio-man', skin: '#dfb58e', hair: '#49372a', hairStyle: 0, shirt: '#7e9c83', pants: '#39494a', shoes: '#443d36' };
export default function Home() {
    return <main className="home-3d">
  <nav className="home-3d-nav"><Link to="/" className="home-3d-brand"><span>O</span>OPERRA<small>WORK, TOGETHER.</small></Link><div><a href="#how-it-works">The experience</a><Link to="/app" className="home-3d-cta">Enter your office ↗</Link></div></nav>
  <section className="home-3d-hero"><div className="home-3d-copy"><div className="home-3d-eyebrow"><i /> A LITTLE CLOSER, FROM ANYWHERE</div><h1>Your people.<br />Your space.<br /><em>One good place.</em></h1><p>A shared 3D office for the moments between meetings. Find your desk, walk over to a teammate, and make remote work feel a little more human.</p><Link to="/app" className="home-3d-cta">Make yourself at home <span>↗</span></Link><small>In your browser. No download. Just you and your team.</small></div><div className="home-3d-room"><div className="home-3d-room-label"><i /> THE EVERYDAY OFFICE, REIMAGINED</div><CharacterStage look={resident} diorama/><div className="home-3d-note"><span>☀</span>A space that feels like yours.<small>Drag to look around.</small></div></div></section>
  <section id="how-it-works" className="home-3d-features">{[['01', 'Show up as yourself.', 'Make a character, pick your outfit, and settle into your own corner.'], ['02', 'Good conversations happen.', 'Walk up to someone to talk. Step into a room for a private meeting.'], ['03', 'Make room for your team.', 'Move furniture, build your space, and find a rhythm that works together.']].map(([n, title, body]) => <article key={n}><span>{n}</span><h2>{title}</h2><p>{body}</p></article>)}</section><footer className="home-3d-footer"><span>OPERRA © {new Date().getFullYear()}</span><span>A little less remote.</span></footer>
    </main>;
}
