// Kafka connection, producer and topic setup (only used when EVENT_BUS=kafka).

const { Kafka, logLevel } = require("kafkajs");
const { TOPIC_CONFIG } = require("./topics");

let kafka;
let producer;

const getKafka = () => {
  if (kafka) return kafka;

  const brokers = (process.env.KAFKA_BROKERS || "localhost:9092").split(",").map((b) => b.trim());
  const sasl = process.env.KAFKA_USERNAME
    ? {
        mechanism: process.env.KAFKA_SASL_MECHANISM || "plain",
        username: process.env.KAFKA_USERNAME,
        password: process.env.KAFKA_PASSWORD,
      }
    : undefined;

  kafka = new Kafka({
    clientId: process.env.KAFKA_CLIENT_ID || "prepwise",
    brokers,
    ssl: process.env.KAFKA_SSL === "true" || Boolean(sasl), // managed Kafka (Confluent, Aiven…) needs TLS
    sasl,
    logLevel: logLevel.ERROR,
    retry: { retries: 3 },
  });
  return kafka;
};

// Idempotent producer: if a send is retried after a network hiccup, the broker
// de-duplicates it, so a message is written to the topic exactly once.
const getProducer = async () => {
  if (producer) return producer;
  const p = getKafka().producer({
    idempotent: true,
    maxInFlightRequests: 1,
    allowAutoTopicCreation: false,
  });
  await p.connect();
  producer = p;
  return producer;
};

const publish = async (topic, key, value, headers = {}) => {
  const p = await getProducer();
  await p.send({
    topic,
    acks: -1, // wait for all in-sync replicas: the message survives a broker failure
    messages: [{ key, value: JSON.stringify(value), headers }],
  });
};

// Create all topics with their partition counts (does nothing if they already exist).
const ensureTopics = async () => {
  const admin = getKafka().admin();
  await admin.connect();
  try {
    const replicationFactor = Number(process.env.KAFKA_REPLICATION_FACTOR || 1);
    const created = await admin.createTopics({
      waitForLeaders: true,
      topics: TOPIC_CONFIG.map((t) => ({ topic: t.name, numPartitions: t.partitions, replicationFactor })),
    });
    if (created) console.log("Kafka topics created");
  } finally {
    await admin.disconnect();
  }
};

const disconnectProducer = async () => {
  if (producer) await producer.disconnect().catch(() => {});
  producer = undefined;
};

module.exports = { getKafka, publish, ensureTopics, disconnectProducer };
