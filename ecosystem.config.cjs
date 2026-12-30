// PM2 process definition (used on the server)
module.exports = {
  apps: [{
    name: 'post-wosch-ads',
    script: 'server.js',
    cwd: __dirname,
    instances: 1, // keep 1: the scheduler and the JSON store run in-process
    exec_mode: 'fork',
    max_memory_restart: '400M',
    env: { NODE_ENV: 'production' },
    out_file: '/root/projects/logs/post-wosch-ads.out.log',
    error_file: '/root/projects/logs/post-wosch-ads.err.log',
    time: true,
  }],
};
