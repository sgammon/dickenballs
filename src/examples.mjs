// One crossing represents one completed operation.
export const examples = [
  {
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
];
