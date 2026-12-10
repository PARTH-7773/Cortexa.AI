import api from "@/api/axios";

const connectGoogle = async () => {
    return await api.get('/integrations/google/connect');
}

const connectInstagram = async () => {
    return await api.get('/integrations/instagram/connect')
}

const disConnectGoogle = async () => {
    return await api.get('/integrations/google/disconnect')
}

const disConnectInstagram = async () => {
    return await api.get('/integrations/instagram/disconnect')
}

const getIntegrations = async () => {
    return await api.get("/integrations/all")
}

export default {
    connectGoogle, connectInstagram, disConnectGoogle, disConnectInstagram, getIntegrations
}