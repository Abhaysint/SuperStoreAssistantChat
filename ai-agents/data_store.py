"""In-memory data store snapshot."""
# Will be expanded if needed for CSV caching
class DataStore:
    def __init__(self):
        self.data = {}
        
    def load(self):
        pass

store = DataStore()
