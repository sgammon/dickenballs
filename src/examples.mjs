// One crossing represents one completed operation.
// Each example opens at /t/<slug>. Those links get shared, so never change a slug.
export const examples = [
  {
    slug: "disk-seek-vs-memory",
    title: "Disk seek vs. memory reference",
    unit: "ns",
    scale: -6,
    source: "https://gist.github.com/jboner/2841832",
    credit: "Historical latency estimates compiled by Jonas Bonér",
    rows: [
      ["Disk seek", 10000000],
      ["Main memory", 100],
    ],
  },
  {
    slug: "aws-az-round-trips",
    title: "AWS availability-zone round trips",
    unit: "ms",
    scale: -3,
    source:
      "https://www.atomai.click/kubernetes-docs/en/networking/06-pod-network-benchmark",
    credit: "Average pod-to-pod ping RTT across 200 probes",
    rows: [
      ["Across AZs", 0.544],
      ["Within one AZ", 0.339],
    ],
  },
  {
    slug: "numbers-every-engineer-should-know",
    title: "Numbers every engineer should know",
    unit: "ns",
    // Slowed until a main memory reference takes one second.
    scale: -7,
    source: "https://gist.github.com/jboner/2841832",
    credit:
      "Latency numbers from Jeff Dean and Peter Norvig, compiled by Jonas Bonér",
    // The tweet preview changes author while this example is loaded.
    author: "jeff",
    rows: [
      ["L1 cache reference", 0.5],
      ["Branch mispredict", 5],
      ["L2 cache reference", 7],
      ["Mutex lock/unlock", 25],
      ["Main memory reference", 100],
      ["Compress 1 KB with Zippy", 3000],
      ["Send 1 KB over 1 Gbps", 10000],
      ["Read 4 KB from SSD", 150000],
      ["Read 1 MB from memory", 250000],
      ["Datacenter round trip", 500000],
      ["Read 1 MB from SSD", 1000000],
      ["Disk seek", 10000000],
      ["Read 1 MB from disk", 20000000],
      ["CA to Netherlands to CA", 150000000],
    ],
  },
  {
    slug: "grace-hopper-nanoseconds",
    title: "Grace Hopper's nanoseconds",
    unit: "ns",
    // As slow as the slider goes: a nanosecond takes a second, a picosecond is still a blur.
    scale: -9,
    source:
      "https://www.si.edu/object/nanoseconds-associated-grace-hopper:nmah_692464",
    credit:
      "Grace Hopper's wire lengths and grains of pepper, held by the Smithsonian",
    rows: [
      ["1 ps: a grain of pepper", 0.001],
      ["1 ns: 11.8 in of wire", 1],
      ["1 µs: 984 ft of wire", 1000],
    ],
  },
];

export const exampleAt = (path) =>
  examples.find((e) => path === "/t/" + e.slug);
