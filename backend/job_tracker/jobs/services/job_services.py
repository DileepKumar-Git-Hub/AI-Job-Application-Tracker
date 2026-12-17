import requests
import logging

REMOTEOK_URL = "https://remoteok.com/api"
ARBEITNOW_URL = "https://arbeitnow.com/api/job-board-api"
logger = logging.getLogger(__name__)

def fetch_remotok_jobs():
    try:
        response = requests.get(
            REMOTEOK_URL,
            headers={"User-Agent": "AI Job Application Tracker"},
            timeout=(3, 10),
        )

        if response.status_code == 200:
            data =response.json()

            jobs = []
            for item in data[1:]:
                jobs.append({
                    "id": item.get("id"),
                    "title": item.get("position"),
                    "company": item.get("company"),
                    "location": item.get("location"),
                    "tags": item.get("tags") or [],
                    "apply_url": item.get("url"),
                    "source": "RemoteOK",
                    "description": item.get("description", ""),
                    "skills": item.get("tags") or [],
                    "salary": item.get("salary", "Not specified"),
                })
            return jobs
        return []
    except requests.RequestException:
        logger.exception('RemoteOK job feed request failed.')
        return []
    

def fetch_arbeitnow_jobs():
    try:
        response = requests.get(ARBEITNOW_URL, timeout=(3, 10))

        if response.status_code == 200:
            data = response.json()
            jobs = []
            for item in data.get("data", []):
                jobs.append({
                    "id": item.get("id"),
                    "title": item.get("title"),
                    "company": item.get("company"),
                    "location": item.get("location"),
                    "tags": item.get("tags") or [],
                    "apply_url": item.get("url"),
                    "source": "ArbeitNow",
                    "description": item.get("description", ""),
                    "skills": item.get("tags") or [],
                    "salary": item.get("salary", "Not specified"),
                })
            return jobs
        return []
    except requests.RequestException:
        logger.exception('ArbeitNow job feed request failed.')
        return []



def get_all_jobs():
    remotok_jobs = fetch_remotok_jobs()
    arbeitnow_jobs = fetch_arbeitnow_jobs()
    all_jobs = remotok_jobs + arbeitnow_jobs
    return all_jobs