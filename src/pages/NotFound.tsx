import { Link } from 'react-router-dom'
import { Compass } from 'lucide-react'
import { Card, EmptyState, Button } from '../components/ui'

export function NotFound() {
  return (
    <Card>
      <EmptyState
        icon={<Compass className="h-6 w-6" />}
        title="Page not found"
        body="That page doesn't exist in this demo."
        action={
          <Link to="/">
            <Button variant="primary">Back to overview</Button>
          </Link>
        }
      />
    </Card>
  )
}
