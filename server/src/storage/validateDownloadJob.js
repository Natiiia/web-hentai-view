module.exports = function validateDownloadJob(job) {
  if (
    !job ||
    !/^[a-f0-9]{32}$/.test(job.id) ||
    !/^\d+$/.test(job.gid) ||
    !/^[a-z0-9]{6,80}$/i.test(job.token) ||
    job.key !== `${job.account}:${job.gid}/${job.token}`
  )
    throw new Error('下载任务记录标识无效，迁移已停止')
}
