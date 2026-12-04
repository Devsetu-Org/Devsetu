# Solution — Return Honest Status Codes on Add Task

Stop hard-coding **200** in the response helper. Pass the real status through so create is **201**, missing list is **404**, bad title is **422**, and unexpected failures are **5xx**.
