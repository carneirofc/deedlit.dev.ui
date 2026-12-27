const minutesAgo = (minutes) => new Date(Date.now() - minutes * 60_000).toISOString();

const folder = ({ id, path, label, interval, scannedMinutesAgo, images, unlabeled }) => ({
  id,
  path,
  label,
  enabled: true,
  recursive: true,
  scan_interval_seconds: interval,
  last_scan_at: minutesAgo(scannedMinutesAgo),
  last_scan_status: "completed",
  last_scan_job_id: null,
  last_error: null,
  image_count: images,
  labeled_count: images - unlabeled,
  unlabeled_count: unlabeled
});

export const listFolders = () => [
  folder({
    id: "folder-landscapes",
    path: "/data/library/landscapes",
    label: "Landscapes",
    interval: 900,
    scannedMinutesAgo: 4,
    images: 1284,
    unlabeled: 12
  }),
  folder({
    id: "folder-abstract",
    path: "/data/library/abstract",
    label: "Abstract studies",
    interval: 1800,
    scannedMinutesAgo: 11,
    images: 642,
    unlabeled: 0
  }),
  folder({
    id: "folder-space",
    path: "/data/library/space",
    label: "Space",
    interval: 3600,
    scannedMinutesAgo: 26,
    images: 318,
    unlabeled: 5
  })
];

const UNLABELED_COUNT = listFolders().reduce((sum, item) => sum + item.unlabeled_count, 0);

export const listUnlabeled = () => ({
  sha256: Array.from({ length: UNLABELED_COUNT }, (_, index) => String(index).padStart(64, "0"))
});

const job = ({
  id,
  path,
  status,
  total,
  processed,
  createdMinutesAgo,
  stage = null,
  stageCounts = {}
}) => ({
  id,
  folder_path: path,
  status,
  total_files: total,
  processed_files: processed,
  failed_files: 0,
  error_message: null,
  created_at: minutesAgo(createdMinutesAgo),
  started_at: minutesAgo(createdMinutesAgo),
  finished_at: status === "completed" ? minutesAgo(createdMinutesAgo - 3) : null,
  current_stage: stage,
  stage_counts: stageCounts
});

export const listJobs = () => [
  job({
    id: "job-0412",
    path: "/data/library/landscapes",
    status: "running",
    total: 240,
    processed: 168,
    createdMinutesAgo: 2,
    stage: "vision:dense",
    stageCounts: {
      hash: 240,
      metadata: 236,
      label: 151,
      "vision:dense": 182,
      "vision:sparse": 204,
      catalog: 236,
      search: 168,
      graph: 221
    }
  }),
  job({
    id: "job-0411",
    path: "/data/library/abstract",
    status: "completed",
    total: 86,
    processed: 86,
    createdMinutesAgo: 38
  }),
  job({
    id: "job-0410",
    path: "/data/library/space",
    status: "completed",
    total: 54,
    processed: 54,
    createdMinutesAgo: 95
  })
];

const SERVICES = [
  {
    name: "catalog",
    detail: { db_ready: true, blob_ready: true },
    inflight: 3,
    perMinute: 212,
    lastOperation: "PUT /blobs/embedding"
  },
  {
    name: "search",
    detail: { collection_ready: true },
    inflight: 1,
    perMinute: 96,
    lastOperation: "upsert point"
  },
  {
    name: "graph",
    detail: { neo4j_ready: true },
    inflight: 1,
    perMinute: 104,
    lastOperation: "write edges"
  },
  { name: "ingest", detail: {}, inflight: 6, perMinute: 118, lastOperation: "folder-scan" },
  { name: "metadata", detail: {}, inflight: 0, perMinute: 87, lastOperation: null },
  {
    name: "labelagent",
    detail: { vision_ready: true },
    inflight: 1,
    perMinute: 9,
    lastOperation: "label image"
  },
  {
    name: "vision",
    detail: { vision_ready: true, text_ready: true, sparse_ready: true },
    inflight: 2,
    perMinute: 94,
    lastOperation: "embed"
  }
];

export const getHealth = () => ({
  status: "ok",
  services: SERVICES.map(({ name, detail }) => ({ name, detail, status: "ok" }))
});

export const getActivity = () => ({
  services: SERVICES.map(({ name, inflight, perMinute, lastOperation }) => ({
    name,
    inflight,
    per_min: perMinute,
    busy: inflight > 0,
    last_op: lastOperation,
    reachable: true
  }))
});
