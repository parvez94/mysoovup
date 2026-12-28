// PM2 process for the mysoovup API.
// One instance on purpose: the audio-processing queue runs inside the process,
// and two copies would process the same uploads twice.
const path = require('node:path');

module.exports = {
  apps: [
    {
      name: 'mysoovup-api',
      cwd: path.join(__dirname, '..', 'server'),
      script: 'dist/index.js',
      node_args: '--env-file=.env',
      exec_mode: 'fork',
      instances: 1,
      max_memory_restart: '1500M',
      kill_timeout: 10000, // let in-flight requests finish on restart
      time: true, // timestamps in logs
      env: { NODE_ENV: 'production' },
    },
  ],
};
