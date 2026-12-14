export default function About() {
  return (
    <main className="page">
      <h2>About</h2>
      <p className="muted">Concept demo built for my application to VTT.</p>
      <p>
        I&apos;m Iman Noorbakhsh, and I built PolyTwin for my application to the Intelligent Automation Expert position (Plastics Processing) at VTT in Tampere, October 2026.
      </p>
      <p>
        PolyTwin is a simulated pilot line that runs entirely in the browser. It shows how PLC and OPC UA process data, an ISA-101 style operator display and a data-driven soft sensor fit together on a
        recycled-plastics extrusion line. The part I care about most is the supervisory loop. It trims zone setpoints and screw speed from the soft-sensor MFI estimate, and it freezes when the
        pressure signal looks abnormal or the model&apos;s inputs leave their training range.
      </p>
      <p>
        I don&apos;t have plastics-industry experience, and I&apos;m not claiming any. The process model is simplified, based on public sources, and hasn&apos;t been validated against a real line.
        Every number on screen comes from the simulation.
      </p>
      <ul className="small">
        <li>
          LinkedIn:{' '}
          <a href="https://www.linkedin.com/in/imannoorbakhsh" target="_blank" rel="noreferrer">
            linkedin.com/in/imannoorbakhsh
          </a>
        </li>
      </ul>
      <p className="xs muted">© 2026 Iman Noorbakhsh. Third-party components are credited on the Methods page.</p>
    </main>
  );
}
