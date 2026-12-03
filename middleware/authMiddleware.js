const jwt = require('jsonwebtoken');

function authMiddleware(req, res, next){
    const authHeader = req.headers.authorization;

    if (!authHeader) {
        return res.status(401).json({error : 'Token manquant'});
    }

    const [scheme, token] = authHeader.split(' ');

    if(scheme !== 'Bearer' || !token){
        return res.status(401).json({error : 'Format token invalide'});
    }

    try{
        const payload = jwt.verify(token, process.env.JWT_SECRET);
        req.user = { id : payload.id, email : payload.email};
        return next();
    } catch(err){
        return res.status(401).json({error : 'Token invalide ou expiré'});
    }
}

module.exports = authMiddleware;