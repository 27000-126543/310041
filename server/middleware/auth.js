function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ code: 401, message: '未登录，请先登录' });
  }

  const token = authHeader.substring(7);
  if (!token) {
    return res.status(401).json({ code: 401, message: '无效的登录凭证' });
  }

  req.userId = token;
  next();
}

module.exports = authMiddleware;
