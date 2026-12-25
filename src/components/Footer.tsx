import { ROUTE_VERSION } from '../data/cities';

export default function Footer() {
  return (
    <footer className="footer" aria-labelledby="footer-title">
      <div className="footer-brand">
        <p className="footer-star" aria-hidden="true">
          ✦
        </p>
        <h2 id="footer-title" className="footer-title">
          SANTA TRACKER
        </h2>
        <p className="footer-by">
          Made by BIGSTODG.{' '}
          <a href="https://github.com/BIGSTODG120" target="_blank" rel="noopener noreferrer">
            github.com/BIGSTODG120
          </a>
        </p>
        <p className="footer-truth">
          A Christmas Eve story powered by each city&rsquo;s real local clock, made for fun. No live
          sleigh feed, no tracking, no accounts.
        </p>
      </div>

      <div className="footer-credits">
        <h3>Credits and sources</h3>
        <ul>
          <li>PROJECT STANDARDS v1.0 by BIGSTODG</li>
          <li>Universal Cinematic Studio Pack V3 by BIGSTODG</li>
          <li>The original file.html prototype, &ldquo;Santa&rsquo;s Delivery Tracker&rdquo;, by BIGSTODG</li>
          <li>Route data v{ROUTE_VERSION}: city coordinates compiled by BIGSTODG, time zones from the IANA Time Zone Database</li>
          <li>World map: hand drawn SVG by BIGSTODG for this project. No third party map data</li>
          <li>Hero painting: generated artwork made for this project. Scenery, not a photo</li>
          <li>React and React DOM, MIT License</li>
          <li>Vite, MIT License. TypeScript, Apache License 2.0</li>
          <li>Vitest, MIT License. Playwright, Apache License 2.0. ESLint, MIT License</li>
        </ul>
        <p className="footer-small">
          Source code under the MIT License. Copyright BIGSTODG. <a href="./LICENSE">Read the license</a>.
        </p>
      </div>
    </footer>
  );
}
