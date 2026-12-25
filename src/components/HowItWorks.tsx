import { ROUTE, ROUTE_VERSION } from '../data/cities';
import { ARRIVAL_WINDOW_START_HOUR, DELIVERY_CUTOFF_HOUR } from '../lib/tracker';
import { formatHour } from '../lib/format';

export default function HowItWorks() {
  return (
    <div className="how-card">
      <div className="how-intro">
        <p className="panel-eyebrow">04 · Plain truth</p>
        <h2 className="section-title" id="how-title">
          How this works
        </h2>
        <p className="section-text">
          This is a Christmas Eve story for fun. It does not watch a real sleigh, and it receives no
          live data from anyone. It reads each city&rsquo;s real local time from your browser and
          applies three simple rules.
        </p>
      </div>

      <ol className="rule-list">
        <li>
          <span className="rule-tag">Before {formatHour(ARRIVAL_WINDOW_START_HOUR)} local time, December 24</span>
          <span>Santa is on the way.</span>
        </li>
        <li>
          <span className="rule-tag">
            {formatHour(ARRIVAL_WINDOW_START_HOUR)} on December 24 to {formatHour(DELIVERY_CUTOFF_HOUR)} on December 25, local time
          </span>
          <span>Santa is here now.</span>
        </li>
        <li>
          <span className="rule-tag">{formatHour(DELIVERY_CUTOFF_HOUR)} or later on December 25, local time</span>
          <span>Gifts are delivered.</span>
        </li>
      </ol>

      <div className="how-grid">
        <div>
          <h3 className="route-subtitle">Why Santa moves west</h3>
          <p className="section-text">
            Christmas morning reaches the east first. Santa follows the night from Auckland to
            Honolulu, so the route runs from east to west.
          </p>
        </div>
        <div>
          <h3 className="route-subtitle">What the route covers</h3>
          <p className="section-text">
            The tracker follows {ROUTE.length} real cities with real time zones. It does not cover
            every town on Earth. If you add a city that is not on the route, the tracker tells you.
          </p>
        </div>
        <div>
          <h3 className="route-subtitle">What stays on your device</h3>
          <p className="section-text">
            Your letters and your stops sit in this browser&rsquo;s local storage. No account, no
            server, no tracking, no cookies. Delete a letter with its Delete button.
          </p>
        </div>
        <div>
          <h3 className="route-subtitle">What the numbers mean</h3>
          <p className="section-text">
            The delivered count and the local clocks follow the three rules above. The gift counter
            and the cheer meter count only the things you do on this page. They are part of the
            game.
          </p>
        </div>
      </div>

      <p className="how-foot">Route data version {ROUTE_VERSION}. Times use the IANA time zone database through your browser.</p>
    </div>
  );
}
