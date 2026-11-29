// Create the Kafka topics with their partition counts:  npm run kafka:topics
require("dotenv").config();
const { ensureTopics } = require("./kafka");
const { TOPIC_CONFIG } = require("./topics");

ensureTopics()
  .then(() => {
    console.table(TOPIC_CONFIG.map(({ name, partitions, key }) => ({ topic: name, partitions, key })));
    process.exit(0);
  })
  .catch((error) => {
    console.error("Could not create topics:", error.message);
    process.exit(1);
  });
