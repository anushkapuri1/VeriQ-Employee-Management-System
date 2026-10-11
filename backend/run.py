import os
from app import create_app

env_name = os.environ.get('FLASK_ENV', 'development')
app = create_app(env_name)

if __name__ == '__main__':
    # Run the Flask development server on port 5000
    app.run(host='127.0.0.1', port=5000, debug=True)
