import sys
import os
import numpy as np
current_dir = os.path.dirname(os.path.abspath(__file__))
parent_dir = os.path.dirname(current_dir)
sys.path.append(parent_dir)



class TimeWindowInterface:
    def __init__(self, workStartTime):
        self._workStartTime = workStartTime
        pass
    
    def timeStrToMinutes(self, timeStr: str):
        h_curr, m_curr, _ = map(int, timeStr.split(':'))
        h_start, m_start, _ = map(int, self._workStartTime.split(':'))

        total_minutes_current = h_curr * 60 + m_curr
        total_minutes_start = h_start * 60 + m_start

        return total_minutes_current
    
    def minutesToTimeStr(self, minutes):
            h_start, m_start, _ = map(int, self._workStartTime.split(':'))
            total_minutes = minutes
            h_new = int(total_minutes // 60)
            m_new = int(total_minutes % 60)
            
            h_new = h_new % 24
            
            return f"{h_new:02d}:{m_new:02d}:00"
