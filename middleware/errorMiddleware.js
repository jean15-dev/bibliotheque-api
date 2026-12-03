function errorMiddleware(err,req, res, next) {

    if(err.type === 'entity.parse.failed'){
        return res.status(400).json({error : 'Corps JSON invalide'});
    }

    const statusCode = err.status || 500;

    if(statusCode >= 500){
        console.error('[Erreur serveur]', err);
        return res.status(500).json({error : 'Erreur interne du serveur'});
    }

    return res.status(statusCode).json({error: err.message});
}

module.exports = errorMiddleware;